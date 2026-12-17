const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const auth = require('../controllers/authController');
const dashboard = require('../controllers/dashboardController');
const anggota = require('../controllers/anggotaController');
const simpanan = require('../controllers/simpananController');
const penarikan = require('../controllers/penarikanController');
const pinjaman = require('../controllers/pinjamanController');
const angsuran = require('../controllers/angsuranController');
const potongan = require('../controllers/potonganGajiController');
const perubahan = require('../controllers/perubahanController');
const laporan = require('../controllers/laporanController');
const parameter = require('../controllers/parameterController');

const router = express.Router();

// Autentikasi
router.post('/auth/login', auth.login);
router.get('/auth/me', authenticate, auth.me);
router.put('/auth/preferences', authenticate, auth.updatePreferences);

// Dashboard (terpisah ketat per peran)
router.get('/dashboard/pengurus', authenticate, authorize('PENGURUS'), dashboard.dashboardPengurus);
router.get('/dashboard/manajer', authenticate, authorize('MANAJER'), dashboard.dashboardManajer);

// Anggota (Proses 01)
router.get('/anggota', authenticate, authorize('PENGURUS', 'MANAJER'), anggota.listAnggota);
router.get('/anggota/:no_anggota', authenticate, authorize('PENGURUS', 'MANAJER'), anggota.getAnggotaDetail);
router.post(
  '/anggota',
  authenticate,
  authorize('PENGURUS'),
  upload.fields([{ name: 'foto', maxCount: 1 }, { name: 'lampiran_file', maxCount: 1 }]),
  anggota.createAnggota
);
router.put(
  '/anggota/:no_anggota',
  authenticate,
  authorize('PENGURUS'),
  upload.fields([{ name: 'foto', maxCount: 1 }]),
  anggota.updateAnggotaPhotoOrStatus
);
router.delete('/anggota/:no_anggota', authenticate, authorize('PENGURUS'), anggota.deleteAnggota);

// Simpanan (Proses 02, 03, 06)
router.get('/simpanan', authenticate, authorize('PENGURUS', 'MANAJER'), simpanan.listSimpanan);
router.get('/simpanan/saldo/:no_anggota', authenticate, authorize('PENGURUS', 'MANAJER'), simpanan.getSaldoAnggota);
router.post('/simpanan', authenticate, authorize('PENGURUS'), upload.single('lampiran_file'), simpanan.createSimpanan);

// Penarikan Simpanan (Proses 07)
router.get('/penarikan', authenticate, authorize('PENGURUS', 'MANAJER'), penarikan.listPenarikan);
router.post('/penarikan', authenticate, authorize('PENGURUS'), upload.single('lampiran_file'), penarikan.createPenarikan);

// Pinjaman (Proses 04)
router.get('/pinjaman', authenticate, authorize('PENGURUS', 'MANAJER'), pinjaman.listPinjaman);
router.get('/pinjaman/simulasi', authenticate, authorize('PENGURUS', 'MANAJER'), pinjaman.hitungSimulasiKelayakan);
router.get('/pinjaman/:id', authenticate, authorize('PENGURUS', 'MANAJER'), pinjaman.getPinjamanDetail);
router.post('/pinjaman/ajukan', authenticate, authorize('PENGURUS'), upload.single('lampiran_file'), pinjaman.ajukanPinjaman);
router.post('/pinjaman/:id/keputusan', authenticate, authorize('MANAJER'), pinjaman.putuskanPinjaman);
router.post('/pinjaman/:id/cairkan', authenticate, authorize('PENGURUS'), upload.single('lampiran_file'), pinjaman.cairkanPinjaman);

// Jadwal & Pembayaran Angsuran (Proses 05)
router.get('/angsuran/pinjaman', authenticate, authorize('PENGURUS', 'MANAJER'), angsuran.listPinjamanBerjalan);
router.get('/angsuran/jadwal/:id_pinjaman', authenticate, authorize('PENGURUS', 'MANAJER'), angsuran.getJadwalPinjaman);
router.post('/angsuran/bayar', authenticate, authorize('PENGURUS'), upload.single('lampiran_file'), angsuran.bayarAngsuranLangsung);

// Potongan Gaji (Proses 05 & 06, Penghubung P & Q)
router.get('/potongan-gaji', authenticate, authorize('PENGURUS', 'MANAJER'), potongan.listPotonganGaji);
router.get('/potongan-gaji/export-csv', authenticate, authorize('PENGURUS', 'MANAJER'), potongan.exportCsvPotongan);
router.post('/potongan-gaji/generate', authenticate, authorize('PENGURUS'), potongan.generatePotonganPeriode);
router.post('/potongan-gaji/terima-hasil', authenticate, authorize('PENGURUS'), potongan.terimaHasilPotongan);

// Perubahan Data Anggota (Proses 08)
router.get('/perubahan', authenticate, authorize('PENGURUS', 'MANAJER'), perubahan.listPerubahan);
router.post('/perubahan', authenticate, authorize('PENGURUS'), upload.single('lampiran_file'), perubahan.createPerubahan);

// Laporan, Arsip Dokumen Keluaran, dan Mutasi Kas (Proses 09 & Semua Proses)
router.get('/laporan/generate', authenticate, authorize('PENGURUS', 'MANAJER'), laporan.generateReport);
router.get('/laporan/arsip', authenticate, authorize('PENGURUS', 'MANAJER'), laporan.listArsipDokumen);
router.post('/laporan/arsip', authenticate, authorize('PENGURUS', 'MANAJER'), laporan.simpanArsipLaporan);
router.post('/laporan/arsip/:id/keputusan', authenticate, authorize('MANAJER'), laporan.putuskanLaporan);
router.get('/laporan/kas', authenticate, authorize('PENGURUS', 'MANAJER'), laporan.listMutasiKas);

// Parameter Koperasi, Demo Reset, & Backup
router.get('/parameter', authenticate, authorize('PENGURUS', 'MANAJER'), parameter.listParameters);
router.put('/parameter/:kode', authenticate, authorize('MANAJER'), parameter.updateParameter);
router.post('/demo/reset', authenticate, authorize('PENGURUS', 'MANAJER'), parameter.resetDemo);
router.get('/backup', authenticate, authorize('MANAJER'), parameter.exportBackup);

module.exports = router;
