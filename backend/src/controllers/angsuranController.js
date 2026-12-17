const { pool, withTransaction } = require('../config/db');
const { catatMutasiKas } = require('../services/kasService');
const { generateDocNumber } = require('../utils/docNumbers');

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

async function listPinjamanBerjalan(req, res) {
  try {
    const { q = '', status = '' } = req.query;
    const where = ["p.status IN ('CAIR', 'LUNAS')"];
    const params = [];
    if (status) { where.push('p.status = ?'); params.push(status); }
    if (q) {
      where.push('(a.nama LIKE ? OR a.no_anggota LIKE ? OR p.no_perjanjian LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const [rows] = await pool.query(
      `SELECT p.*, a.nama, a.bagian,
              (SELECT COUNT(*) FROM jadwal_angsuran j WHERE j.id_pinjaman = p.id_pinjaman AND j.status = 'LUNAS') AS angsuran_lunas,
              (SELECT COUNT(*) FROM jadwal_angsuran j WHERE j.id_pinjaman = p.id_pinjaman) AS total_jadwal
       FROM pinjaman p
       INNER JOIN anggota a ON p.no_anggota = a.no_anggota
       WHERE ${where.join(' AND ')}
       ORDER BY FIELD(p.status, 'CAIR', 'LUNAS'), p.tgl_cair DESC`,
      params
    );

    res.json({ data: rows });
  } catch (err) {
    console.error('List pinjaman berjalan error:', err);
    res.status(500).json({ message: 'Gagal memuat pinjaman berjalan.' });
  }
}

async function getJadwalPinjaman(req, res) {
  try {
    const { id_pinjaman } = req.params;
    const [loanRows] = await pool.query(
      `SELECT p.*, a.nama, a.bagian FROM pinjaman p INNER JOIN anggota a ON p.no_anggota = a.no_anggota WHERE p.id_pinjaman = ?`,
      [id_pinjaman]
    );
    if (loanRows.length === 0) return res.status(404).json({ message: 'Pinjaman tidak ditemukan.' });

    const [jadwal] = await pool.query(
      `SELECT j.*,
              (j.pokok + j.jasa) AS total_angsuran,
              COALESCE((SELECT SUM(b.jumlah) FROM pembayaran_angsuran b WHERE b.id_jadwal = j.id_jadwal), 0) AS sudah_dibayar
       FROM jadwal_angsuran j
       WHERE j.id_pinjaman = ?
       ORDER BY j.angsuran_ke ASC`,
      [id_pinjaman]
    );

    const [pembayaran] = await pool.query(
      `SELECT b.*, j.angsuran_ke, u.nama AS pencatat
       FROM pembayaran_angsuran b
       INNER JOIN jadwal_angsuran j ON b.id_jadwal = j.id_jadwal
       LEFT JOIN pengguna u ON b.dicatat_oleh = u.id_user
       WHERE j.id_pinjaman = ?
       ORDER BY b.tgl_bayar DESC, b.id_bayar DESC`,
      [id_pinjaman]
    );

    res.json({
      pinjaman: loanRows[0],
      jadwal: jadwal.map((j) => ({
        ...j,
        sisa_tagihan_baris: Math.max(0, round2(Number(j.total_angsuran) - Number(j.sudah_dibayar))),
      })),
      pembayaran,
    });
  } catch (err) {
    console.error('Get jadwal error:', err);
    res.status(500).json({ message: 'Gagal memuat jadwal angsuran.' });
  }
}

async function bayarAngsuranLangsung(req, res) {
  try {
    const {
      id_jadwal,
      tgl_bayar,
      jumlah,
      hasil_periksa = 'SESUAI',
      lampiran = 'Bukti Pembayaran Angsuran Langsung',
    } = req.body;

    if (!id_jadwal) return res.status(400).json({ message: 'Baris jadwal angsuran wajib dipilih.' });
    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({ message: 'Pembayaran ditolak: bukti pembayaran harus diperiksa LENGKAP atau SESUAI.' });
    }

    const nominal = Number(jumlah);
    if (!Number.isFinite(nominal) || nominal <= 0) {
      return res.status(400).json({ message: 'Jumlah pembayaran harus lebih dari 0.' });
    }

    const tgl = tgl_bayar || new Date().toISOString().slice(0, 10);
    const file_path = req.file ? `/uploads/dokumen/${req.file.filename}` : null;

    const result = await withTransaction(async (conn) => {
      const [jRows] = await conn.query(
        `SELECT j.*, p.id_pinjaman, p.no_anggota, p.sisa_pinjaman, p.status AS status_pinjaman, p.is_demo, a.nama
         FROM jadwal_angsuran j
         INNER JOIN pinjaman p ON j.id_pinjaman = p.id_pinjaman
         INNER JOIN anggota a ON p.no_anggota = a.no_anggota
         WHERE j.id_jadwal = ?
         FOR UPDATE`,
        [id_jadwal]
      );

      if (jRows.length === 0) {
        const err = new Error('Jadwal angsuran tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const j = jRows[0];
      if (j.status === 'LUNAS' || j.status_pinjaman === 'LUNAS') {
        const err = new Error('Angsuran ini sudah berstatus LUNAS (mencegah pembayaran ganda).');
        err.status = 400;
        throw err;
      }

      const [paidRows] = await conn.query(
        'SELECT COALESCE(SUM(jumlah), 0) AS paid FROM pembayaran_angsuran WHERE id_jadwal = ?',
        [id_jadwal]
      );
      const totalTagihan = round2(Number(j.pokok) + Number(j.jasa));
      const sudahDibayar = Number(paidRows[0].paid || 0);
      const sisaTagihanBaris = round2(totalTagihan - sudahDibayar);

      if (sisaTagihanBaris <= 0) {
        const err = new Error('Tagihan angsuran pada jadwal ini sudah terbayar penuh.');
        err.status = 400;
        throw err;
      }

      if (nominal > sisaTagihanBaris) {
        const err = new Error(
          `Jumlah bayar (Rp ${nominal.toLocaleString('id-ID')}) melebihi sisa tagihan angsuran ke-${j.angsuran_ke} (Rp ${sisaTagihanBaris.toLocaleString('id-ID')}).`
        );
        err.status = 400;
        throw err;
      }

      const sisaPinjamanSesudah = Math.max(0, round2(Number(j.sisa_pinjaman) - nominal));
      const noKuitansi = await generateDocNumber(conn, 'KA', tgl, 'pembayaran_angsuran', 'no_kuitansi');

      const [resBayar] = await conn.query(
        `INSERT INTO pembayaran_angsuran (id_jadwal, id_potongan, tgl_bayar, jumlah, sisa_sesudah, sumber, no_kuitansi, dicatat_oleh, is_demo)
         VALUES (?, NULL, ?, ?, ?, 'LANGSUNG', ?, ?, ?)`,
        [id_jadwal, tgl, nominal, sisaPinjamanSesudah, noKuitansi, req.user.id_user, Boolean(j.is_demo)]
      );
      const idBayar = resBayar.insertId;

      const jadwalStatusBaru = round2(sudahDibayar + nominal) >= totalTagihan ? 'LUNAS' : 'BELUM';
      await conn.query('UPDATE jadwal_angsuran SET status = ? WHERE id_jadwal = ?', [jadwalStatusBaru, id_jadwal]);

      const [belumRows] = await conn.query(
        "SELECT COUNT(*) AS sisa_baris FROM jadwal_angsuran WHERE id_pinjaman = ? AND status = 'BELUM'",
        [j.id_pinjaman]
      );
      const statusPinjamanBaru = Number(belumRows[0].sisa_baris) === 0 || sisaPinjamanSesudah <= 0 ? 'LUNAS' : 'CAIR';

      await conn.query('UPDATE pinjaman SET sisa_pinjaman = ?, status = ? WHERE id_pinjaman = ?', [
        sisaPinjamanSesudah,
        statusPinjamanBaru,
        j.id_pinjaman,
      ]);

      await conn.query(
        `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
         VALUES (?, 'Bukti Pembayaran Angsuran Langsung', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [j.no_anggota, `DM-${noKuitansi}`, tgl, lampiran, file_path, hasil_periksa, req.user.id_user, idBayar, Boolean(j.is_demo)]
      );

      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
         VALUES (?, 'Kuitansi Angsuran', ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?)`,
        [j.no_anggota, noKuitansi, tgl, idBayar, tgl.slice(0, 7), Boolean(j.is_demo)]
      );

      const kas = await catatMutasiKas(conn, {
        tanggal: tgl,
        arah: 'MASUK',
        jumlah: nominal,
        jenis_sumber: 'ANGSURAN',
        id_sumber: idBayar,
        dicatat_oleh: req.user.id_user,
        keterangan: `Angsuran ke-${j.angsuran_ke} langsung - ${j.nama}`,
        is_demo: Boolean(j.is_demo),
      });

      return {
        id_bayar: idBayar,
        no_kuitansi: noKuitansi,
        sisa_pinjaman: sisaPinjamanSesudah,
        status_jadwal: jadwalStatusBaru,
        status_pinjaman: statusPinjamanBaru,
        saldo_kas: kas.saldo_kas,
      };
    });

    res.status(201).json({
      message: `Pembayaran angsuran berhasil dicatat (${result.no_kuitansi}).`,
      data: result,
    });
  } catch (err) {
    console.error('Bayar angsuran error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mencatat pembayaran angsuran.' });
  }
}

module.exports = { listPinjamanBerjalan, getJadwalPinjaman, bayarAngsuranLangsung };
