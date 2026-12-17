const { pool, withTransaction } = require('../config/db');
const { getParameterMap } = require('../services/simpananService');
const { catatMutasiKas } = require('../services/kasService');
const { generateDocNumber } = require('../utils/docNumbers');

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

async function listPinjaman(req, res) {
  try {
    const { status = '', rekomendasi = '', q = '', no_anggota = '', page = 1, limit = 15 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (status) { where.push('p.status = ?'); params.push(status); }
    if (rekomendasi) { where.push('p.rekomendasi = ?'); params.push(rekomendasi); }
    if (no_anggota) { where.push('p.no_anggota = ?'); params.push(no_anggota); }
    if (q) {
      where.push('(a.nama LIKE ? OR a.no_anggota LIKE ? OR p.no_rekomendasi LIKE ? OR p.no_sk LIKE ? OR p.no_perjanjian LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM pinjaman p INNER JOIN anggota a ON p.no_anggota = a.no_anggota ${whereSql}`,
      params
    );
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT p.*, a.nama, a.bagian, a.status AS status_anggota,
              u1.nama AS nama_pencatat, u2.nama AS nama_manajer
       FROM pinjaman p
       INNER JOIN anggota a ON p.no_anggota = a.no_anggota
       LEFT JOIN pengguna u1 ON p.dicatat_oleh = u1.id_user
       LEFT JOIN pengguna u2 ON p.diputuskan_oleh = u2.id_user
       ${whereSql}
       ORDER BY p.tgl_ajuan DESC, p.id_pinjaman DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      data: rows,
      pagination: { page: pageNum, limit: limitNum, total, total_pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    console.error('List pinjaman error:', err);
    res.status(500).json({ message: 'Gagal memuat daftar pinjaman.' });
  }
}

async function getPinjamanDetail(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT p.*, a.nama, a.bagian, a.nik, a.alamat, a.no_hp, a.status AS status_anggota, a.pokok_lunas,
              u1.nama AS nama_pencatat, u2.nama AS nama_manajer
       FROM pinjaman p
       INNER JOIN anggota a ON p.no_anggota = a.no_anggota
       LEFT JOIN pengguna u1 ON p.dicatat_oleh = u1.id_user
       LEFT JOIN pengguna u2 ON p.diputuskan_oleh = u2.id_user
       WHERE p.id_pinjaman = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    const [jadwal] = await pool.query(
      `SELECT j.*,
              COALESCE((SELECT SUM(b.jumlah) FROM pembayaran_angsuran b WHERE b.id_jadwal = j.id_jadwal), 0) AS sudah_dibayar
       FROM jadwal_angsuran j
       WHERE j.id_pinjaman = ?
       ORDER BY j.angsuran_ke ASC`,
      [id]
    );

    const [pembayaran] = await pool.query(
      `SELECT b.*, j.angsuran_ke, u.nama AS pencatat
       FROM pembayaran_angsuran b
       INNER JOIN jadwal_angsuran j ON b.id_jadwal = j.id_jadwal
       LEFT JOIN pengguna u ON b.dicatat_oleh = u.id_user
       WHERE j.id_pinjaman = ?
       ORDER BY b.tgl_bayar DESC, b.id_bayar DESC`,
      [id]
    );

    const [dokumen] = await pool.query(
      `SELECT * FROM dokumen_masuk WHERE no_anggota = ? AND sumber_id = ? ORDER BY tanggal DESC`,
      [rows[0].no_anggota, id]
    );

    res.json({
      pinjaman: rows[0],
      jadwal,
      pembayaran,
      dokumen_masuk: dokumen,
    });
  } catch (err) {
    console.error('Detail pinjaman error:', err);
    res.status(500).json({ message: 'Gagal memuat detail pinjaman.' });
  }
}

async function hitungSimulasiKelayakan(req, res) {
  try {
    const { no_anggota, jumlah_ajuan, jangka_bulan, gaji_saat_ajuan } = req.query;
    const params = await getParameterMap(pool);
    const jasaPersen = Number(params.JASA_PINJAMAN_PERSEN || 1);
    const wajib = Number(params.SIMPANAN_WAJIB || 50000);
    const maksRasio = Number(params.MAKS_RASIO_POTONGAN_PERSEN || 35);

    const jumlah = Number(jumlah_ajuan || 0);
    const jangka = parseInt(jangka_bulan || 1, 10) || 1;
    const gaji = Number(gaji_saat_ajuan || 0);

    let angsuranBerjalan = 0;
    let jumlahPinjamanBerjalan = 0;
    if (no_anggota) {
      const [activeLoans] = await pool.query(
        `SELECT p.id_pinjaman,
                (SELECT (j.pokok + j.jasa) FROM jadwal_angsuran j WHERE j.id_pinjaman = p.id_pinjaman LIMIT 1) AS angsuran_bln
         FROM pinjaman p
         WHERE p.no_anggota = ? AND p.status = 'CAIR'`,
        [no_anggota]
      );
      jumlahPinjamanBerjalan = activeLoans.length;
      for (const l of activeLoans) angsuranBerjalan += Number(l.angsuran_bln || 0);
    }

    const pokokPerBulan = round2(jumlah / jangka);
    const jasaPerBulan = round2((jumlah * jasaPersen) / 100);
    const angsuranPerBulan = round2(pokokPerBulan + jasaPerBulan);
    const totalPotongan = round2(wajib + angsuranBerjalan + angsuranPerBulan);
    const rasioPotongan = gaji > 0 ? round2((totalPotongan / gaji) * 100) : 100;
    const rekomendasiSistem = rasioPotongan <= maksRasio ? 'LAYAK' : 'TIDAK_LAYAK';

    res.json({
      jasa_persen: jasaPersen,
      simpanan_wajib: wajib,
      maks_rasio_potongan: maksRasio,
      pinjaman_berjalan: jumlahPinjamanBerjalan,
      angsuran_berjalan: angsuranBerjalan,
      pokok_per_bulan: pokokPerBulan,
      jasa_per_bulan: jasaPerBulan,
      angsuran_per_bulan: angsuranPerBulan,
      total_potongan: totalPotongan,
      rasio_potongan: rasioPotongan,
      rekomendasi_sistem: rekomendasiSistem,
    });
  } catch (err) {
    console.error('Simulasi kelayakan error:', err);
    res.status(500).json({ message: 'Gagal menghitung simulasi kelayakan pinjaman.' });
  }
}

async function ajukanPinjaman(req, res) {
  try {
    const {
      no_anggota,
      tgl_ajuan,
      jumlah_ajuan,
      jangka_bulan,
      keperluan,
      gaji_saat_ajuan,
      cara_bayar = 'POTONG_GAJI',
      hasil_periksa = 'LENGKAP',
      lampiran = 'Kartu Anggota, Formulir Pengajuan Pinjaman, Slip Gaji Terbaru',
      rekomendasi_override,
    } = req.body;

    if (!no_anggota || !jumlah_ajuan || !jangka_bulan || !keperluan || !gaji_saat_ajuan) {
      return res.status(400).json({ message: 'Seluruh isian pengajuan pinjaman wajib dilengkapi.' });
    }
    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({ message: 'Pengajuan ditolak: pemeriksaan dokumen harus bernilai LENGKAP atau SESUAI.' });
    }

    const jumlah = Number(jumlah_ajuan);
    const jangka = parseInt(jangka_bulan, 10);
    const gaji = Number(gaji_saat_ajuan);
    if (jumlah <= 0 || jangka < 1 || jangka > 60 || gaji <= 0) {
      return res.status(400).json({ message: 'Jumlah pinjaman, jangka waktu (1-60 bulan), dan gaji harus valid.' });
    }

    const tgl = tgl_ajuan || new Date().toISOString().slice(0, 10);
    const file_path = req.file ? `/uploads/dokumen/${req.file.filename}` : null;

    const result = await withTransaction(async (conn) => {
      const [memberRows] = await conn.query('SELECT * FROM anggota WHERE no_anggota = ?', [no_anggota]);
      if (memberRows.length === 0) {
        const err = new Error('Anggota tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const member = memberRows[0];
      if (member.status !== 'AKTIF') {
        const err = new Error('Hanya anggota berstatus AKTIF yang dapat mengajukan pinjaman.');
        err.status = 400;
        throw err;
      }

      const params = await getParameterMap(conn);
      const jasaPersen = Number(params.JASA_PINJAMAN_PERSEN || 1);
      const wajib = Number(params.SIMPANAN_WAJIB || 50000);
      const maksRasio = Number(params.MAKS_RASIO_POTONGAN_PERSEN || 35);

      const [activeLoans] = await conn.query(
        `SELECT p.id_pinjaman,
                (SELECT (j.pokok + j.jasa) FROM jadwal_angsuran j WHERE j.id_pinjaman = p.id_pinjaman LIMIT 1) AS angsuran_bln
         FROM pinjaman p
         WHERE p.no_anggota = ? AND p.status = 'CAIR'`,
        [no_anggota]
      );
      let angsuranBerjalan = 0;
      for (const l of activeLoans) angsuranBerjalan += Number(l.angsuran_bln || 0);

      const pokokPerBulan = round2(jumlah / jangka);
      const jasaPerBulan = round2((jumlah * jasaPersen) / 100);
      const totalPotongan = round2(wajib + angsuranBerjalan + pokokPerBulan + jasaPerBulan);
      const rasioPotongan = round2((totalPotongan / gaji) * 100);

      const rekomendasi = ['LAYAK', 'TIDAK_LAYAK'].includes(rekomendasi_override)
        ? rekomendasi_override
        : rasioPotongan <= maksRasio
          ? 'LAYAK'
          : 'TIDAK_LAYAK';

      const noRekomendasi = await generateDocNumber(conn, 'RK', tgl, 'pinjaman', 'no_rekomendasi');

      const [resPinj] = await conn.query(
        `INSERT INTO pinjaman (
           no_anggota, tgl_ajuan, jumlah_ajuan, jangka_bulan, keperluan, gaji_saat_ajuan,
           tgl_analisis, rasio_potongan, jasa_persen, rekomendasi, no_rekomendasi, dicatat_oleh,
           cara_bayar, sisa_pinjaman, status, is_demo
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'DIAJUKAN', ?)`,
        [
          no_anggota, tgl, jumlah, jangka, keperluan.trim(), gaji,
          tgl, rasioPotongan, jasaPersen, rekomendasi, noRekomendasi, req.user.id_user,
          cara_bayar, Boolean(member.is_demo),
        ]
      );
      const idPinjaman = resPinj.insertId;

      const noForm = await generateDocNumber(conn, 'FPJ', tgl, 'dokumen_masuk', 'no_dokumen');
      await conn.query(
        `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
         VALUES (?, 'Formulir Pengajuan Pinjaman', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [no_anggota, noForm, tgl, lampiran, file_path, hasil_periksa, req.user.id_user, idPinjaman, Boolean(member.is_demo)]
      );

      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
         VALUES (?, 'Rekomendasi Pinjaman', ?, ?, 'MANAJER', 'N', ?, ?, 'MENUNGGU', ?)`,
        [no_anggota, noRekomendasi, tgl, idPinjaman, tgl.slice(0, 7), Boolean(member.is_demo)]
      );

      return { id_pinjaman: idPinjaman, no_rekomendasi: noRekomendasi, rasio_potongan: rasioPotongan, rekomendasi, status: 'DIAJUKAN' };
    });

    res.status(201).json({
      message: `Pengajuan & rekomendasi pinjaman berhasil dikirim ke Manajer (${result.no_rekomendasi}).`,
      data: result,
    });
  } catch (err) {
    console.error('Ajukan pinjaman error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mengajukan pinjaman.' });
  }
}

async function putuskanPinjaman(req, res) {
  try {
    const { id } = req.params;
    const { keputusan, jumlah_disetujui, tgl_keputusan, catatan_keputusan = '' } = req.body;

    if (!['SETUJU', 'TOLAK'].includes(keputusan)) {
      return res.status(400).json({ message: 'Keputusan harus bernilai SETUJU atau TOLAK.' });
    }

    const tgl = tgl_keputusan || new Date().toISOString().slice(0, 10);

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query('SELECT * FROM pinjaman WHERE id_pinjaman = ? FOR UPDATE', [id]);
      if (rows.length === 0) {
        const err = new Error('Pengajuan pinjaman tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const pinjaman = rows[0];
      if (pinjaman.status !== 'DIAJUKAN') {
        const err = new Error(`Pinjaman berstatus ${pinjaman.status} tidak dapat diputuskan lagi.`);
        err.status = 400;
        throw err;
      }

      const nominalSetuju = keputusan === 'SETUJU' ? Number(jumlah_disetujui || pinjaman.jumlah_ajuan) : 0;
      if (keputusan === 'SETUJU' && (nominalSetuju <= 0 || nominalSetuju > Number(pinjaman.jumlah_ajuan))) {
        const err = new Error('Jumlah disetujui harus lebih dari 0 dan tidak melebihi jumlah pengajuan.');
        err.status = 400;
        throw err;
      }

      const newStatus = keputusan === 'SETUJU' ? 'DISETUJUI' : 'DITOLAK';
      const noSk = await generateDocNumber(conn, 'SK', tgl, 'pinjaman', 'no_sk');

      await conn.query(
        `UPDATE pinjaman
         SET keputusan = ?, tgl_keputusan = ?, no_sk = ?, diputuskan_oleh = ?,
             catatan_keputusan = ?, jumlah_disetujui = ?, status = ?
         WHERE id_pinjaman = ?`,
        [keputusan, tgl, noSk, req.user.id_user, catatan_keputusan || null, nominalSetuju, newStatus, id]
      );

      await conn.query(
        `UPDATE dokumen_keluaran
         SET status_persetujuan = 'DISETUJUI', disetujui_oleh = ?, tgl_persetujuan = ?
         WHERE jenis_dokumen = 'Rekomendasi Pinjaman' AND sumber_id = ?`,
        [req.user.id_user, tgl, id]
      );

      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
         VALUES (?, 'Surat Keputusan Pinjaman', ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?, ?, ?)`,
        [pinjaman.no_anggota, noSk, tgl, id, tgl.slice(0, 7), req.user.id_user, tgl, Boolean(pinjaman.is_demo)]
      );

      return { id_pinjaman: Number(id), no_sk: noSk, keputusan, status: newStatus, jumlah_disetujui: nominalSetuju };
    });

    res.json({
      message: `Keputusan Manajer (${result.keputusan}) berhasil disimpan dengan nomor ${result.no_sk}.`,
      data: result,
    });
  } catch (err) {
    console.error('Keputusan pinjaman error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal menyimpan keputusan pinjaman.' });
  }
}

async function cairkanPinjaman(req, res) {
  try {
    const { id } = req.params;
    const {
      tgl_cair,
      hasil_periksa = 'LENGKAP',
      lampiran = 'Surat Perjanjian Pinjaman Bermaterai & Tanda Tangan Anggota',
    } = req.body;

    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({ message: 'Pencairan ditolak: perjanjian pinjaman harus diperiksa LENGKAP atau SESUAI.' });
    }

    const tgl = tgl_cair || new Date().toISOString().slice(0, 10);
    const file_path = req.file ? `/uploads/dokumen/${req.file.filename}` : null;

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT p.*, a.nama FROM pinjaman p INNER JOIN anggota a ON p.no_anggota = a.no_anggota WHERE p.id_pinjaman = ? FOR UPDATE`,
        [id]
      );
      if (rows.length === 0) {
        const err = new Error('Pinjaman tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const pinjaman = rows[0];

      if (pinjaman.status !== 'DISETUJUI') {
        const err = new Error(`Pencairan hanya dapat dilakukan untuk pinjaman berstatus DISETUJUI oleh Manajer (status saat ini: ${pinjaman.status}).`);
        err.status = 400;
        throw err;
      }

      const jumlahCair = Number(pinjaman.jumlah_disetujui);
      const jangka = Number(pinjaman.jangka_bulan);
      const jasaPersen = Number(pinjaman.jasa_persen);

      const noPerjanjian = await generateDocNumber(conn, 'SP', tgl, 'pinjaman', 'no_perjanjian');
      const noBuktiCair = await generateDocNumber(conn, 'BC', tgl, 'pinjaman', 'no_bukti_cair');

      // Hitung jadwal angsuran konsisten (total pokok persis = jumlahCair)
      const basePokok = Math.floor((jumlahCair / jangka) * 100) / 100;
      const jasaBulan = round2((jumlahCair * jasaPersen) / 100);
      let totalKewajiban = 0;

      const baseDate = new Date(`${tgl}T00:00:00Z`);
      for (let ke = 1; ke <= jangka; ke++) {
        const pokok = ke === jangka ? round2(jumlahCair - basePokok * (jangka - 1)) : basePokok;
        const dueDate = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() + ke, baseDate.getUTCDate()));
        const jatuhTempo = dueDate.toISOString().slice(0, 10);

        await conn.query(
          `INSERT INTO jadwal_angsuran (id_pinjaman, angsuran_ke, jatuh_tempo, pokok, jasa, status)
           VALUES (?, ?, ?, ?, ?, 'BELUM')`,
          [id, ke, jatuhTempo, pokok, jasaBulan]
        );
        totalKewajiban = round2(totalKewajiban + pokok + jasaBulan);
      }

      await conn.query(
        `UPDATE pinjaman
         SET no_perjanjian = ?, tgl_cair = ?, no_bukti_cair = ?, sisa_pinjaman = ?, status = 'CAIR'
         WHERE id_pinjaman = ?`,
        [noPerjanjian, tgl, noBuktiCair, totalKewajiban, id]
      );

      await conn.query(
        `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
         VALUES (?, 'Surat Perjanjian Pinjaman', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [pinjaman.no_anggota, noPerjanjian, tgl, lampiran, file_path, hasil_periksa, req.user.id_user, id, Boolean(pinjaman.is_demo)]
      );

      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
         VALUES (?, 'Bukti Pencairan & Jadwal Angsuran', ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?)`,
        [pinjaman.no_anggota, noBuktiCair, tgl, id, tgl.slice(0, 7), Boolean(pinjaman.is_demo)]
      );

      const kas = await catatMutasiKas(conn, {
        tanggal: tgl,
        arah: 'KELUAR',
        jumlah: jumlahCair,
        jenis_sumber: 'PENCAIRAN',
        id_sumber: Number(id),
        dicatat_oleh: req.user.id_user,
        keterangan: `Pencairan pinjaman ${noBuktiCair} - ${pinjaman.nama}`,
        is_demo: Boolean(pinjaman.is_demo),
      });

      return {
        id_pinjaman: Number(id),
        no_perjanjian: noPerjanjian,
        no_bukti_cair: noBuktiCair,
        sisa_pinjaman: totalKewajiban,
        saldo_kas: kas.saldo_kas,
      };
    });

    res.json({
      message: `Pencairan pinjaman berhasil dicatat (${result.no_bukti_cair}) dan jadwal angsuran telah dibuat.`,
      data: result,
    });
  } catch (err) {
    console.error('Cairkan pinjaman error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mencairkan pinjaman.' });
  }
}

module.exports = {
  listPinjaman,
  getPinjamanDetail,
  hitungSimulasiKelayakan,
  ajukanPinjaman,
  putuskanPinjaman,
  cairkanPinjaman,
};
