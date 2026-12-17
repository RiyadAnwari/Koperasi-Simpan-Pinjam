const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { pool, initStorage, tryReconnectAndSync, getStorageStatus } = require('./config/db');
const { seedDemoData } = require('./utils/seedDemo');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static file serving untuk pas foto & dokumen pendukung terarsip
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

app.get('/api/health', async (req, res) => {
  try {
    let status = getStorageStatus();
    if (status.mode === 'local_disk') {
      await tryReconnectAndSync();
      status = getStorageStatus();
    } else {
      await pool.query('SELECT 1');
      status = getStorageStatus();
    }
    res.json({
      status: 'ok',
      database: status.mode === 'mysql' ? 'mysql_connected' : 'local_disk',
      storage: status,
      app: 'Koperasi Simpan Pinjam Karyawan PT ABC',
    });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'error', error: err.message });
  }
});

app.post('/api/storage/sync', async (req, res) => {
  try {
    const result = await tryReconnectAndSync();
    res.json({ ...result, storage: getStorageStatus() });
  } catch (err) {
    res.status(500).json({ synced: false, error: err.message, storage: getStorageStatus() });
  }
});

app.use('/api', apiRoutes);

// Sajikan frontend production build (frontend/dist) agar http://localhost:5000 langsung menampilkan aplikasi web
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Error handler global (termasuk error upload Multer)
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(err.status || 400).json({ message: err.message || 'Terjadi kesalahan pada server.' });
});

initStorage(seedDemoData)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server Backend Koperasi PT ABC berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Gagal menginisialisasi penyimpanan:', err);
    process.exit(1);
  });
