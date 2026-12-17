const { pool, withTransaction } = require('../config/db');
const { generateNoAnggota, generateDocNumber } = require('../utils/docNumbers');
const { getSaldoSimpananAnggota, getParameterMap } = require('../services/simpananService');

function maskNik(nik) {
  if (!nik || nik.length < 8) return nik;
  return `${nik.slice(0, 4)}••••••••${nik.slice(-4)}`;
}

async function listAnggota(req, res) {
  try {
    const { q = '', bagian = '', status = '', page = 1, limit = 10, unmask_nik = 'false' } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (q) {
      where.push('(a.no_anggota LIKE ? OR a.nama LIKE ? OR a.nik LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (bagian) {
      where.push('a.bagian = ?');
      params.push(bagian);
    }
    if (status) {
      where.push('a.status = ?');
      params.push(status);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM anggota a ${whereSql}`, params);
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT a.*,
        COALESCE((SELECT SUM(ts.jumlah) FROM transaksi_simpanan ts WHERE ts.no_anggota = a.no_anggota AND ts.jenis='POKOK'), 0)
          - COALESCE((SELECT SUM(pr.jumlah) FROM penarikan pr WHERE pr.no_anggota = a.no_anggota AND pr.jenis='POKOK'), 0) AS saldo_pokok,
        COALESCE((SELECT SUM(ts.jumlah) FROM transaksi_simpanan ts WHERE ts.no_anggota = a.no_anggota AND ts.jenis='WAJIB'), 0)
          - COALESCE((SELECT SUM(pr.jumlah) FROM penarikan pr WHERE pr.no_anggota = a.no_anggota AND pr.jenis='WAJIB'), 0) AS saldo_wajib,
        COALESCE((SELECT SUM(ts.jumlah) FROM transaksi_simpanan ts WHERE ts.no_anggota = a.no_anggota AND ts.jenis='SUKARELA'), 0)
          - COALESCE((SELECT SUM(pr.jumlah) FROM penarikan pr WHERE pr.no_anggota = a.no_anggota AND pr.jenis='SUKARELA'), 0) AS saldo_sukarela
       FROM anggota a
       ${whereSql}
       ORDER BY a.tgl_daftar DESC, a.no_anggota ASC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const showFullNik = unmask_nik === 'true';
    const data = rows.map((r) => ({
      ...r,
      nik_masked: maskNik(r.nik),
      nik: showFullNik ? r.nik : maskNik(r.nik),
      nik_asli: req.user.peran === 'PENGURUS' || req.user.peran === 'MANAJER' ? r.nik : undefined,
      saldo_pokok: Number(r.saldo_pokok || 0),
      saldo_wajib: Number(r.saldo_wajib || 0),
      saldo_sukarela: Number(r.saldo_sukarela || 0),
      total_simpanan: Number(r.saldo_pokok || 0) + Number(r.saldo_wajib || 0) + Number(r.saldo_sukarela || 0),
    }));

    const [bagianRows] = await pool.query('SELECT DISTINCT bagian FROM anggota ORDER BY bagian ASC');

    res.json({
      data,
      bagian_list: bagianRows.map((b) => b.bagian),
      pagination: { page: pageNum, limit: limitNum, total, total_pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    console.error('List anggota error:', err);
    res.status(500).json({ message: 'Gagal mengambil data anggota.' });
  }
}

async function getAnggotaDetail(req, res) {
  try {
    const { no_anggota } = req.params;
    const [rows] = await pool.query('SELECT * FROM anggota WHERE no_anggota = ?', [no_anggota]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
    }
    const anggota = rows[0];
    const saldo = await getSaldoSimpananAnggota(pool, no_anggota);

    const [simpanan] = await pool.query(
      `SELECT ts.*, u.nama AS pencatat
       FROM transaksi_simpanan ts
       LEFT JOIN pengguna u ON ts.dicatat_oleh = u.id_user
       WHERE ts.no_anggota = ?
       ORDER BY ts.tanggal DESC, ts.id_simpanan DESC`,
      [no_anggota]
    );

    const [penarikan] = await pool.query(
      `SELECT p.*, u.nama AS pencatat
       FROM penarikan p
       LEFT JOIN pengguna u ON p.dicatat_oleh = u.id_user
       WHERE p.no_anggota = ?
       ORDER BY p.tanggal DESC, p.id_tarik DESC`,
      [no_anggota]
    );

    const [pinjaman] = await pool.query(
      `SELECT p.*, u1.nama AS pencatat, u2.nama AS pemutus
       FROM pinjaman p
       LEFT JOIN pengguna u1 ON p.dicatat_oleh = u1.id_user
       LEFT JOIN pengguna u2 ON p.diputuskan_oleh = u2.id_user
       WHERE p.no_anggota = ?
       ORDER BY p.tgl_ajuan DESC, p.id_pinjaman DESC`,
      [no_anggota]
    );

    const [riwayatPerubahan] = await pool.query(
      `SELECT r.*, u.nama AS pencatat
       FROM riwayat_perubahan r
       LEFT JOIN pengguna u ON r.dicatat_oleh = u.id_user
       WHERE r.no_anggota = ?
       ORDER BY r.tanggal DESC, r.id_ubah DESC`,
      [no_anggota]
    );

    const [dokumenMasuk] = await pool.query(
      `SELECT d.*, u.nama AS pemeriksa
       FROM dokumen_masuk d
       LEFT JOIN pengguna u ON d.diperiksa_oleh = u.id_user
       WHERE d.no_anggota = ?
       ORDER BY d.tanggal DESC, d.id_masuk DESC`,
      [no_anggota]
    );

    res.json({
      anggota: { ...anggota, nik_masked: maskNik(anggota.nik) },
      saldo,
      simpanan,
      penarikan,
      pinjaman,
      riwayat_perubahan: riwayatPerubahan,
      dokumen_masuk: dokumenMasuk,
    });
  } catch (err) {
    console.error('Detail anggota error:', err);
    res.status(500).json({ message: 'Gagal mengambil detail anggota.' });
  }
}

async function createAnggota(req, res) {
  try {
    const {
      nik,
      nama,
      tempat_lahir,
      tgl_lahir,
      bagian,
      alamat,
      no_hp,
      tgl_daftar,
      hasil_periksa = 'LENGKAP',
      lampiran = 'Formulir Pendaftaran, KTP, Pas Foto 3x4',
    } = req.body;

    if (!nik || !nama || !tempat_lahir || !tgl_lahir || !bagian || !alamat || !no_hp) {
      return res.status(400).json({ message: 'Seluruh data wajib anggota harus diisi.' });
    }
    if (!/^\d{16}$/.test(String(nik).trim())) {
      return res.status(400).json({ message: 'NIK harus terdiri dari 16 digit angka.' });
    }
    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({
        message: 'Pendaftaran ditolak: hasil pemeriksaan dokumen harus bernilai LENGKAP atau SESUAI.',
      });
    }

    const fotoFile = req.files?.foto?.[0]?.filename ? `/uploads/foto/${req.files.foto[0].filename}` : null;
    const lampiranFile = req.files?.lampiran_file?.[0]?.filename ? `/uploads/dokumen/${req.files.lampiran_file[0].filename}` : null;

    const result = await withTransaction(async (conn) => {
      const [dup] = await conn.query('SELECT no_anggota FROM anggota WHERE nik = ?', [nik.trim()]);
      if (dup.length > 0) {
        const err = new Error(`NIK ${nik} sudah terdaftar dengan nomor anggota ${dup[0].no_anggota}.`);
        err.status = 409;
        throw err;
      }

      const params = await getParameterMap(conn);
      const masaBerlakuTahun = parseInt(params.MASA_BERLAKU_KTA_TAHUN || '3', 10) || 3;

      const noAnggota = await generateNoAnggota(conn);
      const tglDaftarVal = tgl_daftar || new Date().toISOString().slice(0, 10);
      const dt = new Date(tglDaftarVal);
      dt.setFullYear(dt.getFullYear() + masaBerlakuTahun);
      const berlakuSampai = dt.toISOString().slice(0, 10);

      await conn.query(
        `INSERT INTO anggota (no_anggota, nik, nama, tempat_lahir, tgl_lahir, bagian, alamat, no_hp, foto, tgl_daftar, berlaku_dari, berlaku_sampai, status, pokok_lunas, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TERDAFTAR', FALSE, FALSE)`,
        [noAnggota, nik.trim(), nama.trim(), tempat_lahir.trim(), tgl_lahir, bagian.trim(), alamat.trim(), no_hp.trim(), fotoFile, tglDaftarVal, tglDaftarVal, berlakuSampai]
      );

      const noForm = await generateDocNumber(conn, 'FP', tglDaftarVal, 'dokumen_masuk', 'no_dokumen');
      await conn.query(
        `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, is_demo)
         VALUES (?, 'Formulir Pendaftaran Anggota Baru', ?, ?, ?, ?, ?, ?, FALSE)`,
        [noAnggota, noForm, tglDaftarVal, lampiran, lampiranFile, hasil_periksa, req.user.id_user]
      );

      const noKta = `KTA/${noAnggota}`;
      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, periode, status_persetujuan, is_demo)
         VALUES (?, 'Kartu Tanda Anggota', ?, ?, 'ANGGOTA', 'A', ?, 'DISETUJUI', FALSE)`,
        [noAnggota, noKta, tglDaftarVal, tglDaftarVal.slice(0, 7)]
      );

      const [created] = await conn.query('SELECT * FROM anggota WHERE no_anggota = ?', [noAnggota]);
      return created[0];
    });

    res.status(201).json({
      message: `Anggota berhasil didaftarkan dengan Nomor Anggota ${result.no_anggota} (status: TERDAFTAR).`,
      data: result,
    });
  } catch (err) {
    console.error('Create anggota error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mendaftarkan anggota.' });
  }
}

async function updateAnggotaPhotoOrStatus(req, res) {
  try {
    const { no_anggota } = req.params;
    const { status } = req.body;
    const fotoFile = req.files?.foto?.[0]?.filename ? `/uploads/foto/${req.files.foto[0].filename}` : null;

    const [rows] = await pool.query('SELECT * FROM anggota WHERE no_anggota = ?', [no_anggota]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
    }
    const existing = rows[0];

    const updates = [];
    const params = [];
    if (fotoFile) {
      updates.push('foto = ?');
      params.push(fotoFile);
    }
    if (status && ['TERDAFTAR', 'AKTIF', 'NONAKTIF'].includes(status)) {
      if (status === 'AKTIF' && !existing.pokok_lunas) {
        return res.status(400).json({ message: 'Status AKTIF hanya berlaku setelah simpanan pokok dilunasi.' });
      }
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'Tidak ada pembaruan yang dikirim. Untuk mengubah data identitas, gunakan menu Perubahan Data Anggota.' });
    }

    params.push(no_anggota);
    await pool.query(`UPDATE anggota SET ${updates.join(', ')} WHERE no_anggota = ?`, params);

    const [updated] = await pool.query('SELECT * FROM anggota WHERE no_anggota = ?', [no_anggota]);
    res.json({ message: 'Data anggota berhasil diperbarui.', data: updated[0] });
  } catch (err) {
    console.error('Update anggota error:', err);
    res.status(500).json({ message: 'Gagal memperbarui data anggota.' });
  }
}

async function deleteAnggota(req, res) {
  try {
    const { no_anggota } = req.params;
    const [rows] = await pool.query('SELECT * FROM anggota WHERE no_anggota = ?', [no_anggota]);
    if (rows.length === 0) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });

    const [txSimp] = await pool.query('SELECT COUNT(*) AS c FROM transaksi_simpanan WHERE no_anggota = ?', [no_anggota]);
    const [txPinj] = await pool.query('SELECT COUNT(*) AS c FROM pinjaman WHERE no_anggota = ?', [no_anggota]);
    const [txTarik] = await pool.query('SELECT COUNT(*) AS c FROM penarikan WHERE no_anggota = ?', [no_anggota]);

    if (txSimp[0].c > 0 || txPinj[0].c > 0 || txTarik[0].c > 0) {
      await pool.query("UPDATE anggota SET status = 'NONAKTIF' WHERE no_anggota = ?", [no_anggota]);
      return res.json({
        message: 'Anggota memiliki riwayat transaksi keuangan sehingga status diubah menjadi NONAKTIF (jejak audit tetap terjaga).',
        soft_deleted: true,
      });
    }

    await withTransaction(async (conn) => {
      await conn.query('DELETE FROM dokumen_keluaran WHERE no_anggota = ?', [no_anggota]);
      await conn.query('DELETE FROM dokumen_masuk WHERE no_anggota = ?', [no_anggota]);
      await conn.query('DELETE FROM riwayat_perubahan WHERE no_anggota = ?', [no_anggota]);
      await conn.query('DELETE FROM anggota WHERE no_anggota = ?', [no_anggota]);
    });

    res.json({ message: 'Data anggota berhasil dihapus permanen.', soft_deleted: false });
  } catch (err) {
    console.error('Delete anggota error:', err);
    res.status(500).json({ message: 'Gagal menghapus data anggota.' });
  }
}

module.exports = {
  listAnggota,
  getAnggotaDetail,
  createAnggota,
  updateAnggotaPhotoOrStatus,
  deleteAnggota,
};
