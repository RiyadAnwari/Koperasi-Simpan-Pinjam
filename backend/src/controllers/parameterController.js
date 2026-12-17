const { pool, withTransaction } = require('../config/db');
const { seedDemoData } = require('../utils/seedDemo');

async function listParameters(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, u.nama AS nama_pengubah
       FROM parameter_koperasi p
       LEFT JOIN pengguna u ON p.diubah_oleh = u.id_user
       ORDER BY p.perlu_konfirmasi ASC, p.kode_parameter ASC`
    );

    const parsed = rows.map((r) => ({
      ...r,
      perlu_konfirmasi: Boolean(r.perlu_konfirmasi),
      riwayat: r.riwayat_json ? (typeof r.riwayat_json === 'string' ? JSON.parse(r.riwayat_json) : r.riwayat_json) : [],
    }));

    res.json({ data: parsed });
  } catch (err) {
    console.error('List parameters error:', err);
    res.status(500).json({ message: 'Gagal memuat parameter koperasi.' });
  }
}

async function updateParameter(req, res) {
  try {
    const { kode } = req.params;
    const { nilai, keterangan } = req.body;
    if (nilai === undefined || String(nilai).trim() === '') {
      return res.status(400).json({ message: 'Nilai parameter baru tidak boleh kosong.' });
    }

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query('SELECT * FROM parameter_koperasi WHERE kode_parameter = ? FOR UPDATE', [kode]);
      if (rows.length === 0) {
        const err = new Error('Parameter tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const existing = rows[0];
      const nilaiBaru = String(nilai).trim();

      if (['SIMPANAN_POKOK', 'SIMPANAN_WAJIB', 'JASA_PINJAMAN_PERSEN', 'MAKS_RASIO_POTONGAN_PERSEN', 'MASA_BERLAKU_KTA_TAHUN'].includes(kode)) {
        const num = Number(nilaiBaru);
        if (!Number.isFinite(num) || num <= 0) {
          const err = new Error(`Nilai untuk ${kode} harus berupa angka lebih dari 0.`);
          err.status = 400;
          throw err;
        }
      }

      const prevHistory = existing.riwayat_json
        ? typeof existing.riwayat_json === 'string'
          ? JSON.parse(existing.riwayat_json)
          : existing.riwayat_json
        : [];

      const entry = {
        tanggal: new Date().toISOString(),
        nilai_lama: existing.nilai,
        nilai_baru: nilaiBaru,
        diubah_oleh: req.user.nama,
        id_user: req.user.id_user,
      };
      const newHistory = [entry, ...prevHistory].slice(0, 30);

      await conn.query(
        `UPDATE parameter_koperasi
         SET nilai = ?, keterangan = COALESCE(?, keterangan), diubah_oleh = ?, riwayat_json = ?
         WHERE kode_parameter = ?`,
        [nilaiBaru, keterangan || null, req.user.id_user, JSON.stringify(newHistory), kode]
      );

      return { kode_parameter: kode, nilai_lama: existing.nilai, nilai_baru: nilaiBaru, riwayat: newHistory };
    });

    res.json({
      message: `Parameter ${result.kode_parameter} berhasil diperbarui menjadi ${result.nilai_baru}.`,
      data: result,
    });
  } catch (err) {
    console.error('Update parameter error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal memperbarui parameter koperasi.' });
  }
}

async function resetDemo(req, res) {
  try {
    const result = await withTransaction(async (conn) => {
      return await seedDemoData(conn);
    });
    res.json({
      message: 'Data awal koperasi berhasil dipulihkan.',
      data: result,
    });
  } catch (err) {
    console.error('Reset demo error:', err);
    res.status(500).json({ message: 'Gagal me-reset data DEMO: ' + err.message });
  }
}

async function exportBackup(req, res) {
  try {
    const tables = [
      'pengguna',
      'parameter_koperasi',
      'anggota',
      'potongan_gaji',
      'transaksi_simpanan',
      'pinjaman',
      'jadwal_angsuran',
      'pembayaran_angsuran',
      'penarikan',
      'riwayat_perubahan',
      'mutasi_kas',
      'dokumen_masuk',
      'dokumen_keluaran',
    ];
    const backup = { exported_at: new Date().toISOString(), exported_by: req.user.username, tables: {} };
    for (const t of tables) {
      const cols = t === 'pengguna' ? 'id_user, nama, username, peran, aktif, created_at' : '*';
      const [rows] = await pool.query(`SELECT ${cols} FROM ${t}`);
      backup.tables[t] = rows;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="backup_koperasi_pt_abc_${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (err) {
    console.error('Backup error:', err);
    res.status(500).json({ message: 'Gagal membuat cadangan basis data.' });
  }
}

module.exports = { listParameters, updateParameter, resetDemo, exportBackup };
