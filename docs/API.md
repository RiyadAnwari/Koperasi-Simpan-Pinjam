# Dokumentasi REST API — Sistem Informasi Koperasi PT ABC

Base URL: `http://localhost:5000/api`  
Seluruh endpoint terproteksi mewajibkan header: `Authorization: Bearer <JWT_TOKEN>`

## 1. Autentikasi & Preferensi
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `POST` | `/auth/login` | Publik | Login dengan `{ username, password }`, mengembalikan JWT & profil |
| `GET` | `/auth/me` | Login | Mendapatkan profil & preferensi tampilan pengguna aktif |
| `PUT` | `/auth/preferences` | Login | Menyimpan JSON `preferensi_tema` pengguna |

## 2. Dashboard
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/dashboard/pengurus` | `PENGURUS` | Statistik anggota, simpanan, pinjaman, grafik 6 bulan, aktivitas |
| `GET` | `/dashboard/manajer` | `MANAJER` | Kas koperasi, pinjaman menunggu, ringkasan angsuran/potongan, komposisi simpanan |

## 3. Anggota (Proses 01)
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/anggota` | `PENGURUS`, `MANAJER` | Daftar anggota + pencarian, filter `bagian` & `status`, pagination, masking NIK |
| `GET` | `/anggota/:no_anggota` | `PENGURUS`, `MANAJER` | Detail profil, saldo per jenis simpanan, riwayat transaksi & perubahan |
| `POST` | `/anggota` | `PENGURUS` | Pendaftaran anggota baru (`multipart/form-data`), wajib `hasil_periksa` LENGKAP/SESUAI |
| `PUT` | `/anggota/:no_anggota` | `PENGURUS` | Pembaruan foto atau status anggota |
| `DELETE` | `/anggota/:no_anggota` | `PENGURUS` | Hapus anggota (otomatis NONAKTIF jika sudah punya transaksi keuangan) |

## 4. Simpanan & Penarikan (Proses 02, 03, 06, 07)
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/simpanan` | `PENGURUS`, `MANAJER` | Daftar `transaksi_simpanan` dengan filter jenis, sumber, periode |
| `GET` | `/simpanan/saldo/:no_anggota` | `PENGURUS`, `MANAJER` | Perhitungan saldo POKOK, WAJIB, SUKARELA secara real-time |
| `POST` | `/simpanan` | `PENGURUS` | Catat setoran langsung (otomatis aktivasi status `AKTIF` jika `POKOK`) + `mutasi_kas` |
| `GET` | `/penarikan` | `PENGURUS`, `MANAJER` | Daftar penarikan simpanan |
| `POST` | `/penarikan` | `PENGURUS` | Catat penarikan (validasi saldo anggota & saldo kas agar tidak negatif) |

## 5. Pinjaman & Angsuran (Proses 04 & 05)
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/pinjaman` | `PENGURUS`, `MANAJER` | Daftar pengajuan & status pinjaman |
| `GET` | `/pinjaman/simulasi` | `PENGURUS`, `MANAJER` | Simulasi angsuran & rasio potongan dari `parameter_koperasi` |
| `GET` | `/pinjaman/:id` | `PENGURUS`, `MANAJER` | Detail pinjaman, jadwal angsuran, riwayat pembayaran |
| `POST` | `/pinjaman/ajukan` | `PENGURUS` | Input pengajuan, analisis kelayakan, & rekomendasi ke Manajer |
| `POST` | `/pinjaman/:id/keputusan` | `MANAJER` | Keputusan `SETUJU` / `TOLAK` + nomor SK (hanya Manajer) |
| `POST` | `/pinjaman/:id/cairkan` | `PENGURUS` | Perjanjian, pencairan kas (`KELUAR`), dan generate `jadwal_angsuran` |
| `GET` | `/angsuran/pinjaman` | `PENGURUS`, `MANAJER` | Daftar pinjaman berstatus `CAIR` / `LUNAS` |
| `GET` | `/angsuran/jadwal/:id_pinjaman` | `PENGURUS`, `MANAJER` | Jadwal angsuran & riwayat pembayaran |
| `POST` | `/angsuran/bayar` | `PENGURUS` | Pembayaran angsuran langsung (mencegah bayar ganda & melebihi tagihan) |

## 6. Potongan Gaji, Perubahan Data, Laporan & Parameter
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/potongan-gaji` | `PENGURUS`, `MANAJER` | Daftar potongan per periode |
| `POST` | `/potongan-gaji/generate` | `PENGURUS` | Penghubung P: Susun potongan simpanan wajib & angsuran periode berjalan |
| `GET` | `/potongan-gaji/export-csv` | `PENGURUS`, `MANAJER` | Ekspor CSV daftar potongan untuk Subsistem Penggajian |
| `POST` | `/potongan-gaji/terima-hasil` | `PENGURUS` | Penghubung Q: Catat / impor CSV hasil potongan dan perbarui saldo & kas |
| `GET` | `/perubahan` | `PENGURUS`, `MANAJER` | Riwayat perubahan data anggota (`riwayat_perubahan`) |
| `POST` | `/perubahan` | `PENGURUS` | Ubah data anggota & catat `nilai_lama` -> `nilai_baru` |
| `GET` | `/laporan/generate` | `PENGURUS`, `MANAJER` | Menyusun data live untuk 12 kategori laporan |
| `GET` | `/laporan/arsip` | `PENGURUS`, `MANAJER` | Daftar arsip `dokumen_keluaran` |
| `POST` | `/laporan/arsip` | `PENGURUS`, `MANAJER` | Arsipkan laporan untuk diperiksa Manajer |
| `POST` | `/laporan/arsip/:id/keputusan` | `MANAJER` | Persetujuan / penolakan laporan operasional oleh Manajer |
| `GET` | `/laporan/kas` | `PENGURUS`, `MANAJER` | Buku mutasi kas koperasi (`mutasi_kas`) |
| `GET` | `/parameter` | `PENGURUS`, `MANAJER` | Membaca ketentuan pada `parameter_koperasi` |
| `PUT` | `/parameter/:kode` | `MANAJER` | Mengubah nilai parameter koperasi & menyimpan riwayat |
| `POST` | `/demo/reset` | `PENGURUS`, `MANAJER` | Mengembalikan data berlabel `DEMO` ke kondisi awal |
| `GET` | `/backup` | `MANAJER` | Mengunduh cadangan penuh seluruh 13 tabel dalam format JSON |
