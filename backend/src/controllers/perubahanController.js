const { pool, withTransaction } = require('../config/db');
const { generateDocNumber } = require('../utils/docNumbers');

const ALLOWED_FIELDS = ['nama', 'tempat_lahir', 'tgl_lahir', 'bagian', 'alamat', 'no_hp'];

async function listPerubahan(req, res) {
  try {
    const { q = '', no_anggota = '', page = 1, limit = 15 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (no_anggota) { where.push('r.no_anggota = ?'); params.push(no_anggota); }
    if (q) {
      where.push('(a.nama LIKE ? OR a.no_anggota LIKE ? OR r.no_bukti LIKE ? OR r.nama_field LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM riwayat_perubahan r INNER JOIN anggota a ON r.no_anggota = a.no_anggota ${whereSql}`,
      params
    );
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT r.*, a.nama, a.bagian, u.nama AS pencatat
       FROM riwayat_perubahan r
       INNER JOIN anggota a ON r.no_anggota = a.no_anggota
       LEFT JOIN pengguna u ON r.dicatat_oleh = u.id_user
       ${whereSql}
       ORDER BY r.tanggal DESC, r.id_ubah DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      data: rows,
      pagination: { page: pageNum, limit: limitNum, total, total_pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    console.error('List perubahan error:', err);
    res.status(500).json({ message: 'Gagal memuat riwayat perubahan data anggota.' });
  }
}

async function createPerubahan(req, res) {
  try {
    const {
      no_anggota,
      tanggal,
      nama_field,
      nilai_baru,
      alasan,
      dokumen_pendukung,
      hasil_periksa = 'LENGKAP',
    } = req.body;

    if (!no_anggota || !nama_field || !nilai_baru || !alasan || !dokumen_pendukung) {
      return res.status(400).json({ message: 'Seluruh field perubahan data wajib diisi.' });
    }
    if (!ALLOWED_FIELDS.includes(nama_field)) {
      return res.status(400).json({ message: `Kolom ${nama_field} tidak dapat diubah melalui proses ini.` });
    }
    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({ message: 'Perubahan ditolak: dokumen pendukung harus diperiksa LENGKAP atau SESUAI.' });
    }

    const tgl = tanggal || new Date().toISOString().slice(0, 10);
    const file_path = req.file ? `/uploads/dokumen/${req.file.filename}` : null;

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query('SELECT * FROM anggota WHERE no_anggota = ? FOR UPDATE', [no_anggota]);
      if (rows.length === 0) {
        const err = new Error('Anggota tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const member = rows[0];
      const nilaiLama = String(member[nama_field] || '');
      const nilaiBaruTrim = String(nilai_baru).trim();

      if (nilaiLama === nilaiBaruTrim) {
        const err = new Error('Nilai baru sama dengan nilai lama saat ini.');
        err.status = 400;
        throw err;
      }

      await conn.query(`UPDATE anggota SET ${nama_field} = ? WHERE no_anggota = ?`, [nilaiBaruTrim, no_anggota]);

      const noBukti = await generateDocNumber(conn, 'BK', tgl, 'riwayat_perubahan', 'no_bukti');
      const [resUbah] = await conn.query(
        `INSERT INTO riwayat_perubahan (no_anggota, tanggal, nama_field, nilai_lama, nilai_baru, alasan, dokumen_pendukung, no_bukti, dicatat_oleh, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [no_anggota, tgl, nama_field, nilaiLama, nilaiBaruTrim, alasan.trim(), dokumen_pendukung.trim(), noBukti, req.user.id_user, Boolean(member.is_demo)]
      );
      const idUbah = resUbah.insertId;

      const noForm = await generateDocNumber(conn, 'FPD', tgl, 'dokumen_masuk', 'no_dokumen');
      await conn.query(
        `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
         VALUES (?, 'Formulir Perubahan Data Anggota', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [no_anggota, noForm, tgl, dokumen_pendukung.trim(), file_path, hasil_periksa, req.user.id_user, idUbah, Boolean(member.is_demo)]
      );

      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
         VALUES (?, 'Bukti Konfirmasi Perubahan Data', ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?)`,
        [no_anggota, noBukti, tgl, idUbah, tgl.slice(0, 7), Boolean(member.is_demo)]
      );

      return {
        id_ubah: idUbah,
        no_bukti: noBukti,
        nama_field,
        nilai_lama: nilaiLama,
        nilai_baru: nilaiBaruTrim,
      };
    });

    res.status(201).json({
      message: `Perubahan data anggota berhasil disimpan (${result.no_bukti}).`,
      data: result,
    });
  } catch (err) {
    console.error('Create perubahan error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mencatat perubahan data anggota.' });
  }
}

module.exports = { listPerubahan, createPerubahan };
