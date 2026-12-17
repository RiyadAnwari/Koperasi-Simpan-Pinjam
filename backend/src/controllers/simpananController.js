const { pool, withTransaction } = require('../config/db');
const { getSaldoSimpananAnggota, catatSetoranSimpanan } = require('../services/simpananService');

async function listSimpanan(req, res) {
  try {
    const { jenis = '', sumber = '', no_anggota = '', q = '', start_date = '', end_date = '', page = 1, limit = 15 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (jenis) { where.push('ts.jenis = ?'); params.push(jenis); }
    if (sumber) { where.push('ts.sumber = ?'); params.push(sumber); }
    if (no_anggota) { where.push('ts.no_anggota = ?'); params.push(no_anggota); }
    if (start_date) { where.push('ts.tanggal >= ?'); params.push(start_date); }
    if (end_date) { where.push('ts.tanggal <= ?'); params.push(end_date); }
    if (q) {
      where.push('(a.nama LIKE ? OR a.no_anggota LIKE ? OR ts.no_bukti LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM transaksi_simpanan ts INNER JOIN anggota a ON ts.no_anggota = a.no_anggota ${whereSql}`,
      params
    );
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT ts.*, a.nama, a.bagian, u.nama AS pencatat,
              dm.hasil_periksa, dm.lampiran, dm.file_path
       FROM transaksi_simpanan ts
       INNER JOIN anggota a ON ts.no_anggota = a.no_anggota
       LEFT JOIN pengguna u ON ts.dicatat_oleh = u.id_user
       LEFT JOIN dokumen_masuk dm ON dm.sumber_id = ts.id_simpanan AND dm.jenis_dokumen LIKE 'Bukti Setoran Simpanan%'
       ${whereSql}
       ORDER BY ts.tanggal DESC, ts.id_simpanan DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const [setorSums] = await pool.query('SELECT jenis, COALESCE(SUM(jumlah), 0) AS total FROM transaksi_simpanan GROUP BY jenis');
    const [tarikSums] = await pool.query('SELECT jenis, COALESCE(SUM(jumlah), 0) AS total FROM penarikan GROUP BY jenis');
    const ringkasan = { POKOK: 0, WAJIB: 0, SUKARELA: 0 };
    for (const r of setorSums) ringkasan[r.jenis] += Number(r.total);
    for (const r of tarikSums) ringkasan[r.jenis] -= Number(r.total);

    res.json({
      data: rows,
      ringkasan: {
        pokok: Math.max(0, ringkasan.POKOK),
        wajib: Math.max(0, ringkasan.WAJIB),
        sukarela: Math.max(0, ringkasan.SUKARELA),
        total: Math.max(0, ringkasan.POKOK + ringkasan.WAJIB + ringkasan.SUKARELA),
      },
      pagination: { page: pageNum, limit: limitNum, total, total_pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    console.error('List simpanan error:', err);
    res.status(500).json({ message: 'Gagal memuat transaksi simpanan.' });
  }
}

async function getSaldoAnggota(req, res) {
  try {
    const { no_anggota } = req.params;
    const [rows] = await pool.query('SELECT no_anggota, nama, bagian, status, pokok_lunas FROM anggota WHERE no_anggota = ?', [no_anggota]);
    if (rows.length === 0) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
    const saldo = await getSaldoSimpananAnggota(pool, no_anggota);
    res.json({ anggota: rows[0], saldo });
  } catch (err) {
    console.error('Get saldo error:', err);
    res.status(500).json({ message: 'Gagal menghitung saldo simpanan.' });
  }
}

async function createSimpanan(req, res) {
  try {
    const file_path = req.file ? `/uploads/dokumen/${req.file.filename}` : null;
    const payload = {
      ...req.body,
      sumber: 'LANGSUNG',
      tanggal: req.body.tanggal || new Date().toISOString().slice(0, 10),
      file_path,
    };

    const result = await withTransaction(async (conn) => {
      return await catatSetoranSimpanan(conn, payload, req.user.id_user);
    });

    res.status(201).json({
      message: result.activated
        ? `Setoran simpanan pokok berhasil dicatat (${result.no_bukti}). Status anggota kini AKTIF.`
        : `Setoran simpanan ${payload.jenis} berhasil dicatat (${result.no_bukti}).`,
      data: result,
    });
  } catch (err) {
    console.error('Create simpanan error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mencatat setoran simpanan.' });
  }
}

module.exports = { listSimpanan, getSaldoAnggota, createSimpanan };
