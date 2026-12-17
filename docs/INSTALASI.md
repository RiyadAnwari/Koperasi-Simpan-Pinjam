# Panduan Instalasi — Sistem Informasi Koperasi Simpan Pinjam PT ABC

## 1. Prasyarat Sistem
- **Node.js** v18+ (teruji pada v24.20.0) & npm
- **MySQL 8.x** atau **MariaDB 10.4+** (misalnya dari XAMPP)

## 2. Konfigurasi Database
1. Pastikan server MySQL/MariaDB aktif (port default `3306`).
2. Anda dapat membuat skema dan mengisi data demo menggunakan salah satu dari dua cara berikut:

### Cara A: Melalui Skrip Node.js (Direkomendasikan)
```bash
cd backend
cp .env.example .env
npm install
npm run db:init
npm run db:seed
```

### Cara B: Impor SQL Langsung (phpMyAdmin / MySQL CLI)
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p koperasi_pt_abc < database/seed_demo.sql
```

## 3. Konfigurasi Environment (`backend/.env`)
```env
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=koperasi_pt_abc
JWT_SECRET=ganti_dengan_secret_acak_minimal_32_karakter
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5173
```

## 4. Menjalankan Backend dan Frontend
Terminal 1 (Backend):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend):
```bash
cd frontend
npm install
npm run dev
```

Aplikasi web dapat diakses melalui `http://localhost:5173`.
Pada produksi, jalankan `npm run build` di folder `frontend` untuk menghasilkan berkas statis di `frontend/dist`.

### Mode Penyimpanan Ganda (MySQL + Disk Lokal Otomatis)
- **Saat MySQL terhubung:** seluruh transaksi dibaca dan ditulis langsung ke MySQL (`koperasi_pt_abc`), serta otomatis dicerminkan ke berkas disk lokal `backend/data/koperasi_local.sqlite`.
- **Saat MySQL tidak aktif / terputus:** aplikasi tetap berjalan normal dan menyimpan seluruh transaksi ke disk lokal `backend/data/koperasi_local.sqlite`. Ketika MySQL kembali aktif, perubahan offline otomatis disinkronkan ke MySQL saat server dimulai atau melalui tombol status penyimpanan di header.

## 5. Catatan `[Perlu konfirmasi]` dari Dokumen Laporan
Beberapa ketentuan yang masih ditandai `[Perlu konfirmasi]` pada laporan sumber telah dibuat **dapat dikonfigurasi oleh Manajer** pada menu **Parameter Koperasi**:
- `ALAMAT_KOPERASI` & `TELP_KOPERASI`
- `MAKS_RASIO_POTONGAN_PERSEN` (batas acuan rasio potongan gaji untuk analisis kelayakan pinjaman)
- `MASA_BERLAKU_KTA_TAHUN`
- Pertukaran data dengan Subsistem Penggajian (Penghubung P & Q) diimplementasikan melalui **ekspor & impor CSV** dan pencatatan status (`DIKIRIM`, `DIPROSES`, `SELESAI`) tanpa klaim integrasi API eksternal.
