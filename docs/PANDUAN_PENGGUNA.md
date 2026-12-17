# Panduan Penggunaan Aplikasi

## 1. Masuk ke Sistem (Login)
- Buka aplikasi pada `http://localhost:5173`.
- Masukkan **Username** dan **Password** akun Pengurus (`pengurus.riyad` — Muhammad Riyad Anwari) atau Manajer (`manajer.zaky` — Zaky Habib Zeneti), password awal `Password123!`.
- Aplikasi otomatis mengarahkan ke **Dashboard Pengurus** atau **Dashboard Manajer** sesuai peran.

## 2. Alur Kerja Pengurus Koperasi
1. **Pendaftaran Anggota Baru (Proses 01):**
   Buka **Data Anggota** → klik **Daftar Anggota Baru** → isi identitas lengkap (NIK 16 digit), pilih hasil pemeriksaan dokumen `LENGKAP`/`SESUAI` → sistem menerbitkan nomor anggota 8 digit dengan status `TERDAFTAR` dan Kartu Tanda Anggota (Output 1).
2. **Aktivasi & Setoran Simpanan (Proses 02 & 03):**
   Buka **Simpanan** → klik **Input Setoran Simpanan** → pilih anggota `TERDAFTAR` untuk mencatat **Simpanan Pokok** (status anggota otomatis berubah menjadi `AKTIF`), atau anggota `AKTIF` untuk mencatat **Simpanan Sukarela**. Kuitansi dapat langsung dicetak.
3. **Pengajuan & Pencairan Pinjaman (Proses 04):**
   - Buka **Pinjaman** → klik **Ajukan & Analisis Pinjaman** → sistem otomatis membaca jasa dari `parameter_koperasi` dan menghitung rasio potongan terhadap gaji.
   - Setelah **Manajer** memutuskan `SETUJU`, tombol **Cairkan** muncul pada baris pinjaman berstatus `DISETUJUI`. Pengurus memverifikasi perjanjian pinjaman lalu mencairkan dana; jadwal angsuran terbentuk otomatis dan `mutasi_kas` berkurang.
4. **Pembayaran Angsuran Langsung (Proses 05):**
   Buka **Jadwal & Angsuran** → pilih pinjaman → klik **Bayar Langsung** pada baris angsuran yang berstatus `BELUM`. Sistem menolak pembayaran melebihi sisa tagihan atau pembayaran ganda.
5. **Potongan Gaji Bulanan P & Q (Proses 05 & 06):**
   Buka **Potongan Gaji** → pilih periode (`YYYY-MM`) → klik **Susun & Kirim Laporan (P)** → unduh CSV lewat **Ekspor CSV (P)**. Setelah hasil potongan diterima kembali dari Subsistem Penggajian, klik **Catat / Impor Hasil (Q)** untuk memperbarui simpanan wajib, angsuran, dan kas secara atomik.
6. **Penarikan Simpanan (Proses 07) & Perubahan Data (Proses 08):**
   Gunakan menu **Penarikan Simpanan** (validasi saldo agar tidak minus) dan **Perubahan Data** (otomatis mencatat `nilai_lama` dan `nilai_baru` di `riwayat_perubahan`).

## 3. Alur Kerja Manajer Koperasi
1. **Keputusan Pinjaman:** Melalui **Dashboard Manajer** atau menu **Keputusan Pinjaman**, tinjau rekomendasi Pengurus lalu klik **Putuskan** (`SETUJU` atau `TOLAK`) untuk menerbitkan Surat Keputusan Pinjaman.
2. **Pemeriksaan & Persetujuan Laporan:** Buka menu **Laporan** → tab **Arsip & Persetujuan Manajer** untuk memeriksa dan menyetujui/menolak laporan operasional.
3. **Parameter Koperasi, Backup & Reset Demo:** Pada menu **Parameter Koperasi**, Manajer dapat mengubah jasa pinjaman, besaran simpanan wajib/pokok, melihat riwayat perubahan parameter, mengunduh backup database, dan me-reset data DEMO.

## 4. Kustomisasi Tampilan
Klik menu **Pengaturan Tampilan** (ikon palet di header atau sidebar) untuk mengubah warna utama, warna sidebar, warna aksen, mode terang/gelap, ukuran sidebar, kerapatan tabel, dan ukuran teks secara langsung.
