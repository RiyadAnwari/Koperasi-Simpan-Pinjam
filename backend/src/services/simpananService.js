const { generateDocNumber } = require('../utils/docNumbers');
const { catatMutasiKas } = require('./kasService');

/**
 * Menghitung saldo simpanan anggota per jenis dari seluruh setoran dikurangi penarikan.
 */
async function getSaldoSimpananAnggota(conn, noAnggota, sampaiTanggal = null) {
  const dateFilter = sampaiTanggal ? ' AND tanggal <= ?' : '';
  const params = sampaiTanggal ? [noAnggota, sampaiTanggal] : [noAnggota];

  const [setorRows] = await conn.query(
    `SELECT jenis, COALESCE(SUM(jumlah), 0) AS total
     FROM transaksi_simpanan
     WHERE no_anggota = ?${dateFilter}
     GROUP BY jenis`,
    params
  );

  const [tarikRows] = await conn.query(
    `SELECT jenis, COALESCE(SUM(jumlah), 0) AS total
     FROM penarikan
     WHERE no_anggota = ?${dateFilter}
     GROUP BY jenis`,
    params
  );

  const saldo = { POKOK: 0, WAJIB: 0, SUKARELA: 0 };
  for (const r of setorRows) saldo[r.jenis] += Number(r.total);
  for (const r of tarikRows) saldo[r.jenis] -= Number(r.total);

  return {
    POKOK: Math.max(0, saldo.POKOK),
    WAJIB: Math.max(0, saldo.WAJIB),
    SUKARELA: Math.max(0, saldo.SUKARELA),
    TOTAL: Math.max(0, saldo.POKOK + saldo.WAJIB + saldo.SUKARELA),
  };
}

async function getParameterMap(conn) {
  const [rows] = await conn.query('SELECT kode_parameter, nilai FROM parameter_koperasi');
  const map = {};
  for (const r of rows) map[r.kode_parameter] = r.nilai;
  return map;
}

async function catatSetoranSimpanan(conn, payload, userId) {
  const {
    no_anggota,
    jenis,
    sumber = 'LANGSUNG',
    cara_setor = 'TUNAI',
    tanggal,
    jumlah,
    id_potongan = null,
    hasil_periksa = 'SESUAI',
    lampiran = 'Bukti Setoran Simpanan',
    file_path = null,
    no_dokumen_masuk = null,
  } = payload;

  if (!['POKOK', 'WAJIB', 'SUKARELA'].includes(jenis)) {
    const err = new Error('Jenis simpanan tidak valid.');
    err.status = 400;
    throw err;
  }

  if (sumber === 'LANGSUNG' && !['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
    const err = new Error('Dokumen bukti setoran belum memenuhi status pemeriksaan LENGKAP atau SESUAI.');
    err.status = 400;
    throw err;
  }

  const nominal = Number(jumlah);
  if (!Number.isFinite(nominal) || nominal <= 0) {
    const err = new Error('Jumlah setoran harus lebih dari 0.');
    err.status = 400;
    throw err;
  }

  const [memberRows] = await conn.query(
    'SELECT * FROM anggota WHERE no_anggota = ? FOR UPDATE',
    [no_anggota]
  );
  if (memberRows.length === 0) {
    const err = new Error('Anggota tidak ditemukan.');
    err.status = 404;
    throw err;
  }
  const member = memberRows[0];

  if (member.status === 'NONAKTIF') {
    const err = new Error('Anggota berstatus NONAKTIF tidak dapat melakukan setoran simpanan.');
    err.status = 400;
    throw err;
  }

  if (jenis === 'POKOK') {
    if (member.pokok_lunas) {
      const err = new Error('Simpanan pokok anggota ini sudah lunas sebelumnya.');
      err.status = 400;
      throw err;
    }
  } else {
    if (member.status !== 'AKTIF') {
      const err = new Error('Simpanan wajib dan sukarela hanya dapat dicatat untuk anggota berstatus AKTIF (lunasi simpanan pokok terlebih dahulu).');
      err.status = 400;
      throw err;
    }
  }

  const saldoSebelumMap = await getSaldoSimpananAnggota(conn, no_anggota);
  const saldoSesudah = saldoSebelumMap[jenis] + nominal;

  const prefixMap = {
    POKOK: 'BSP',
    SUKARELA: 'BSS',
    WAJIB: sumber === 'POTONG_GAJI' ? 'BPW' : 'BSW',
  };
  const noBukti = await generateDocNumber(conn, prefixMap[jenis], tanggal, 'transaksi_simpanan', 'no_bukti');

  const [resSimp] = await conn.query(
    `INSERT INTO transaksi_simpanan
       (no_anggota, id_potongan, jenis, sumber, cara_setor, tanggal, jumlah, saldo_sesudah, dicatat_oleh, no_bukti, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      no_anggota,
      sumber === 'POTONG_GAJI' ? id_potongan : null,
      jenis,
      sumber,
      sumber === 'LANGSUNG' ? cara_setor : null,
      tanggal,
      nominal,
      saldoSesudah,
      userId,
      noBukti,
      Boolean(member.is_demo),
    ]
  );
  const idSimpanan = resSimp.insertId;

  // Jika POKOK, aktifkan status keanggotaan
  if (jenis === 'POKOK') {
    await conn.query(
      "UPDATE anggota SET status = 'AKTIF', pokok_lunas = TRUE WHERE no_anggota = ?",
      [no_anggota]
    );
  }

  // Catat dokumen_masuk untuk setoran langsung
  if (sumber === 'LANGSUNG') {
    const jenisDokMasuk = jenis === 'POKOK' ? 'Bukti Setoran Simpanan Pokok' : jenis === 'SUKARELA' ? 'Bukti Setoran Simpanan Sukarela' : 'Bukti Setoran Simpanan Wajib';
    await conn.query(
      `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [no_anggota, jenisDokMasuk, no_dokumen_masuk || `DM-${noBukti}`, tanggal, lampiran, file_path, hasil_periksa, userId, idSimpanan, Boolean(member.is_demo)]
    );
  }

  // Catat dokumen_keluaran (Kuitansi atau Bukti Potongan)
  const jenisKeluaran =
    jenis === 'POKOK'
      ? 'Kuitansi Simpanan Pokok'
      : jenis === 'SUKARELA'
        ? 'Kuitansi Simpanan Sukarela'
        : sumber === 'POTONG_GAJI'
          ? 'Bukti Potongan Simpanan Wajib'
          : 'Kuitansi Simpanan Wajib';

  await conn.query(
    `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
     VALUES (?, ?, ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?)`,
    [no_anggota, jenisKeluaran, noBukti, tanggal, idSimpanan, tanggal.slice(0, 7), Boolean(member.is_demo)]
  );

  // Catat mutasi kas MASUK
  const kasResult = await catatMutasiKas(conn, {
    tanggal,
    arah: 'MASUK',
    jumlah: nominal,
    jenis_sumber: 'SIMPANAN',
    id_sumber: idSimpanan,
    dicatat_oleh: userId,
    keterangan: `${jenisKeluaran} - ${member.nama} (${no_anggota})`,
    is_demo: Boolean(member.is_demo),
  });

  return {
    id_simpanan: idSimpanan,
    no_bukti: noBukti,
    saldo_sesudah: saldoSesudah,
    saldo_kas: kasResult.saldo_kas,
    activated: jenis === 'POKOK',
  };
}

module.exports = { getSaldoSimpananAnggota, getParameterMap, catatSetoranSimpanan };
