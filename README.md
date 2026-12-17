# Sistem Informasi Koperasi Simpan Pinjam Karyawan PT ABC

Aplikasi web administrasi koperasi simpan pinjam berbasis **Three-Tier Architecture** (Presentation Layer, Application Layer, Database Layer) yang dibangun berdasarkan dokumen utama **Laporan Sistem Koperasi Simpan Pinjam PT ABC** (proses bisnis To-Be 01 s/d 09, 13 tabel basis data relasional, 11 dokumen input, dan 23 dokumen keluaran).

## Teknologi

- **Frontend (Presentation Layer):** React.js 18, Vite, TypeScript, Tailwind CSS, Lucide React, Recharts, React Router, jsPDF, SheetJS (`xlsx`).
- **Backend (Application Layer):** Node.js, Express.js, REST API, JWT, bcryptjs, Multer.
- **Database (Database Layer):** MySQL / MariaDB (13 tabel utama berelasi Foreign Key + transaksi database atomik).

## Struktur Folder

```
├── backend/              # Application Layer (REST API, RBAC, Services, Controllers)
├── frontend/             # Presentation Layer (React + Vite + TypeScript + Tailwind)
├── database/
│   ├── schema.sql        # Skema 13 tabel + indeks + constraint
│   └── seed_demo.sql     # Data awal DEMO & akun pengujian
├── docs/
│   ├── INSTALASI.md      # Panduan instalasi lengkap
│   ├── API.md            # Dokumentasi endpoint REST API
│   └── PANDUAN_PENGGUNA.md
└── .env.example          # Template konfigurasi environment
```

## Tim Pengembang & Peran Proyek

| Nama | Peran di Proyek | Peran di Aplikasi |
|---|---|---|
| **Zaky Habib Zeneti** | System Architect & Database Engineer | Manajer Koperasi (`manajer.zaky`) & Anggota (`64362727`) |
| **Muhammad Riyad Anwari** | Lead Full-Stack Developer | Pengurus Koperasi (`pengurus.riyad`) & Anggota (`64362726`) |
| **Muhammad Vicky Amanullah** | Backend & REST API Developer | Anggota Koperasi (`64362723` · Pinjaman Aktif) |
| **Rahul** | Frontend & UI/UX Designer | Anggota Koperasi (`64362724` · Simpanan & Penarikan) |
| **Heru** | QA & System Analyst | Anggota Koperasi (`64362725` · Pengajuan & Pinjaman Lunas) |

## Akun Pengujian Awal

| Peran | Nama | Username | Password |
|---|---|---|---|
| **PENGURUS** | Muhammad Riyad Anwari | `pengurus.riyad` | `Password123!` |
| **MANAJER** | Zaky Habib Zeneti | `manajer.zaky` | `Password123!` |

> Anggota koperasi tidak memiliki akun login dan dilayani melalui Pengurus Koperasi.

## Menjalankan Aplikasi Secara Lokal

1. **Siapkan Database MySQL / MariaDB** (misalnya via XAMPP):
   - Jalankan service MySQL pada port `3306`.
   - Salin `backend/.env.example` menjadi `backend/.env` dan sesuaikan kredensial DB jika perlu.
   - Inisialisasi skema & isi data DEMO:
     ```bash
     cd backend
     npm install
     npm run db:init
     npm run db:seed
     ```
2. **Jalankan Backend (Port 5000):**
   ```bash
   cd backend
   npm run dev
   ```
3. **Jalankan Frontend (Port 5173):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Buka browser ke `http://localhost:5173`.
