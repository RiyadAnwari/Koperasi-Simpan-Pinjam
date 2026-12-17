-- =============================================================================
-- SISTEM INFORMASI KOPERASI SIMPAN PINJAM KARYAWAN PT ABC
-- Basis Data MySQL / MariaDB (13 Tabel Utama Sesuai Rancangan To-Be & Kamus Data)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS koperasi_pt_abc
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE koperasi_pt_abc;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS dokumen_keluaran;
DROP TABLE IF EXISTS dokumen_masuk;
DROP TABLE IF EXISTS mutasi_kas;
DROP TABLE IF EXISTS riwayat_perubahan;
DROP TABLE IF EXISTS penarikan;
DROP TABLE IF EXISTS pembayaran_angsuran;
DROP TABLE IF EXISTS transaksi_simpanan;
DROP TABLE IF EXISTS potongan_gaji;
DROP TABLE IF EXISTS jadwal_angsuran;
DROP TABLE IF EXISTS pinjaman;
DROP TABLE IF EXISTS parameter_koperasi;
DROP TABLE IF EXISTS anggota;
DROP TABLE IF EXISTS pengguna;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. Tabel pengguna (Akun Pengurus & Manajer)
CREATE TABLE pengguna (
  id_user INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  peran ENUM('PENGURUS', 'MANAJER') NOT NULL,
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  preferensi_tema JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Tabel parameter_koperasi (Ketentuan Koperasi)
CREATE TABLE parameter_koperasi (
  kode_parameter VARCHAR(30) PRIMARY KEY,
  nilai VARCHAR(100) NOT NULL,
  keterangan VARCHAR(200) NOT NULL,
  perlu_konfirmasi BOOLEAN NOT NULL DEFAULT FALSE,
  diubah_oleh INT NULL,
  riwayat_json JSON NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_parameter_user FOREIGN KEY (diubah_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 3. Tabel anggota (R1 Register Anggota)
CREATE TABLE anggota (
  no_anggota VARCHAR(10) PRIMARY KEY,
  nik VARCHAR(16) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  tempat_lahir VARCHAR(50) NOT NULL,
  tgl_lahir DATE NOT NULL,
  bagian VARCHAR(60) NOT NULL,
  alamat VARCHAR(200) NOT NULL,
  no_hp VARCHAR(15) NOT NULL,
  foto VARCHAR(255) NULL,
  tgl_daftar DATE NOT NULL,
  berlaku_dari DATE NOT NULL,
  berlaku_sampai DATE NOT NULL,
  status ENUM('TERDAFTAR', 'AKTIF', 'NONAKTIF') NOT NULL DEFAULT 'TERDAFTAR',
  pokok_lunas BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. Tabel potongan_gaji (R5 Potongan Gaji Bulanan)
CREATE TABLE potongan_gaji (
  id_potongan INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NOT NULL,
  periode CHAR(7) NOT NULL,
  wajib DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  angsuran DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  tgl_kirim DATE NULL,
  tgl_hasil DATE NULL,
  tgl_potong DATE NULL,
  status ENUM('DIKIRIM', 'DIPROSES', 'SELESAI') NOT NULL DEFAULT 'DIKIRIM',
  dicatat_oleh INT NOT NULL,
  catatan VARCHAR(200) NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT uq_potongan_anggota_periode UNIQUE (no_anggota, periode),
  CONSTRAINT fk_potongan_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_potongan_user FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 5. Tabel transaksi_simpanan (R2 Pokok, R3 Sukarela, R5 Wajib)
CREATE TABLE transaksi_simpanan (
  id_simpanan INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NOT NULL,
  id_potongan INT NULL,
  jenis ENUM('POKOK', 'WAJIB', 'SUKARELA') NOT NULL,
  sumber ENUM('LANGSUNG', 'POTONG_GAJI') NOT NULL,
  cara_setor ENUM('TUNAI', 'TRANSFER') NULL,
  tanggal DATE NOT NULL,
  jumlah DECIMAL(14,2) NOT NULL,
  saldo_sesudah DECIMAL(14,2) NOT NULL,
  dicatat_oleh INT NOT NULL,
  no_bukti VARCHAR(30) NOT NULL UNIQUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_simpanan_jumlah CHECK (jumlah > 0),
  CONSTRAINT fk_simpanan_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_simpanan_potongan FOREIGN KEY (id_potongan) REFERENCES potongan_gaji(id_potongan),
  CONSTRAINT fk_simpanan_user FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 6. Tabel pinjaman (R4 Register Pinjaman)
CREATE TABLE pinjaman (
  id_pinjaman INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NOT NULL,
  tgl_ajuan DATE NOT NULL,
  jumlah_ajuan DECIMAL(14,2) NOT NULL,
  jangka_bulan TINYINT NOT NULL,
  keperluan VARCHAR(100) NOT NULL,
  gaji_saat_ajuan DECIMAL(14,2) NOT NULL,
  tgl_analisis DATE NULL,
  rasio_potongan DECIMAL(5,2) NULL,
  jasa_persen DECIMAL(5,2) NULL,
  rekomendasi ENUM('LAYAK', 'TIDAK_LAYAK') NULL,
  no_rekomendasi VARCHAR(30) NULL UNIQUE,
  dicatat_oleh INT NOT NULL,
  keputusan ENUM('SETUJU', 'TOLAK') NULL,
  tgl_keputusan DATE NULL,
  no_sk VARCHAR(30) NULL UNIQUE,
  diputuskan_oleh INT NULL,
  catatan_keputusan VARCHAR(255) NULL,
  jumlah_disetujui DECIMAL(14,2) NULL,
  no_perjanjian VARCHAR(30) NULL UNIQUE,
  cara_bayar ENUM('POTONG_GAJI', 'LANGSUNG') NOT NULL DEFAULT 'POTONG_GAJI',
  tgl_cair DATE NULL,
  no_bukti_cair VARCHAR(30) NULL UNIQUE,
  sisa_pinjaman DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('DIAJUKAN', 'DISETUJUI', 'DITOLAK', 'CAIR', 'LUNAS') NOT NULL DEFAULT 'DIAJUKAN',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_pinjaman_ajuan CHECK (jumlah_ajuan > 0),
  CONSTRAINT chk_pinjaman_jangka CHECK (jangka_bulan >= 1 AND jangka_bulan <= 60),
  CONSTRAINT fk_pinjaman_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_pinjaman_pencatat FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user),
  CONSTRAINT fk_pinjaman_manajer FOREIGN KEY (diputuskan_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 7. Tabel jadwal_angsuran
CREATE TABLE jadwal_angsuran (
  id_jadwal INT AUTO_INCREMENT PRIMARY KEY,
  id_pinjaman INT NOT NULL,
  angsuran_ke TINYINT NOT NULL,
  jatuh_tempo DATE NOT NULL,
  pokok DECIMAL(14,2) NOT NULL,
  jasa DECIMAL(14,2) NOT NULL,
  status ENUM('BELUM', 'LUNAS') NOT NULL DEFAULT 'BELUM',
  CONSTRAINT uq_jadwal_pinjaman_ke UNIQUE (id_pinjaman, angsuran_ke),
  CONSTRAINT fk_jadwal_pinjaman FOREIGN KEY (id_pinjaman) REFERENCES pinjaman(id_pinjaman)
) ENGINE=InnoDB;

-- 8. Tabel pembayaran_angsuran (R5 Angsuran)
CREATE TABLE pembayaran_angsuran (
  id_bayar INT AUTO_INCREMENT PRIMARY KEY,
  id_jadwal INT NOT NULL,
  id_potongan INT NULL,
  tgl_bayar DATE NOT NULL,
  jumlah DECIMAL(14,2) NOT NULL,
  sisa_sesudah DECIMAL(14,2) NOT NULL,
  sumber ENUM('LANGSUNG', 'POTONG_GAJI') NOT NULL,
  no_kuitansi VARCHAR(30) NOT NULL UNIQUE,
  dicatat_oleh INT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_angsuran_jumlah CHECK (jumlah > 0),
  CONSTRAINT fk_bayar_jadwal FOREIGN KEY (id_jadwal) REFERENCES jadwal_angsuran(id_jadwal),
  CONSTRAINT fk_bayar_potongan FOREIGN KEY (id_potongan) REFERENCES potongan_gaji(id_potongan),
  CONSTRAINT fk_bayar_user FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 9. Tabel penarikan (R6 Register Penarikan)
CREATE TABLE penarikan (
  id_tarik INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NOT NULL,
  jenis ENUM('POKOK', 'WAJIB', 'SUKARELA') NOT NULL,
  tanggal DATE NOT NULL,
  jumlah DECIMAL(14,2) NOT NULL,
  saldo_sebelum DECIMAL(14,2) NOT NULL,
  saldo_sesudah DECIMAL(14,2) NOT NULL,
  no_bukti VARCHAR(30) NOT NULL UNIQUE,
  dicatat_oleh INT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_penarikan_jumlah CHECK (jumlah > 0),
  CONSTRAINT chk_penarikan_saldo CHECK (saldo_sesudah >= 0),
  CONSTRAINT fk_penarikan_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_penarikan_user FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 10. Tabel riwayat_perubahan (R7 Riwayat Perubahan Data)
CREATE TABLE riwayat_perubahan (
  id_ubah INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NOT NULL,
  tanggal DATE NOT NULL,
  nama_field VARCHAR(40) NOT NULL,
  nilai_lama VARCHAR(200) NOT NULL,
  nilai_baru VARCHAR(200) NOT NULL,
  alasan VARCHAR(100) NOT NULL,
  dokumen_pendukung VARCHAR(100) NOT NULL,
  no_bukti VARCHAR(30) NOT NULL UNIQUE,
  dicatat_oleh INT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_riwayat_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_riwayat_user FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 11. Tabel mutasi_kas (Kas Koperasi Terpusat)
CREATE TABLE mutasi_kas (
  id_kas INT AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL,
  arah ENUM('MASUK', 'KELUAR') NOT NULL,
  jumlah DECIMAL(14,2) NOT NULL,
  saldo_kas DECIMAL(14,2) NOT NULL,
  jenis_sumber ENUM('SIMPANAN', 'ANGSURAN', 'PENCAIRAN', 'PENARIKAN') NOT NULL,
  id_sumber INT NOT NULL,
  dicatat_oleh INT NOT NULL,
  keterangan VARCHAR(200) NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_kas_jumlah CHECK (jumlah > 0),
  CONSTRAINT chk_kas_saldo CHECK (saldo_kas >= 0),
  CONSTRAINT fk_kas_user FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 12. Tabel dokumen_masuk (Arsip Formulir & Pemeriksaan Manual Pengurus)
CREATE TABLE dokumen_masuk (
  id_masuk INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NULL,
  jenis_dokumen VARCHAR(60) NOT NULL,
  no_dokumen VARCHAR(30) NULL UNIQUE,
  tanggal DATE NOT NULL,
  lampiran VARCHAR(200) NOT NULL,
  file_path VARCHAR(255) NULL,
  hasil_periksa ENUM('LENGKAP', 'TIDAK_LENGKAP', 'SESUAI', 'TIDAK_SESUAI') NOT NULL,
  diperiksa_oleh INT NOT NULL,
  sumber_id INT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_masuk_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_masuk_user FOREIGN KEY (diperiksa_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- 13. Tabel dokumen_keluaran (Arsip 23 Bukti, Kuitansi, dan Laporan)
CREATE TABLE dokumen_keluaran (
  id_dokumen INT AUTO_INCREMENT PRIMARY KEY,
  no_anggota VARCHAR(10) NULL,
  jenis_dokumen VARCHAR(60) NOT NULL,
  no_dokumen VARCHAR(30) NOT NULL UNIQUE,
  tanggal DATE NOT NULL,
  tujuan ENUM('ANGGOTA', 'MANAJER') NOT NULL,
  arsip ENUM('A', 'N', 'C') NOT NULL DEFAULT 'C',
  sumber_id INT NULL,
  periode CHAR(7) NULL,
  status_persetujuan ENUM('MENUNGGU', 'DISETUJUI', 'DITOLAK') NOT NULL DEFAULT 'MENUNGGU',
  disetujui_oleh INT NULL,
  tgl_persetujuan DATE NULL,
  catatan_manajer VARCHAR(200) NULL,
  data_snapshot JSON NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_keluar_anggota FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  CONSTRAINT fk_keluar_manajer FOREIGN KEY (disetujui_oleh) REFERENCES pengguna(id_user)
) ENGINE=InnoDB;

-- Indeks untuk kinerja kueri sesuai Bagian 1.H Laporan
CREATE INDEX idx_simpanan_anggota ON transaksi_simpanan(no_anggota);
CREATE INDEX idx_simpanan_tanggal ON transaksi_simpanan(tanggal);
CREATE INDEX idx_simpanan_potongan ON transaksi_simpanan(id_potongan);
CREATE INDEX idx_pinjaman_anggota ON pinjaman(no_anggota);
CREATE INDEX idx_pinjaman_status ON pinjaman(status);
CREATE INDEX idx_bayar_potongan ON pembayaran_angsuran(id_potongan);
CREATE INDEX idx_potongan_anggota ON potongan_gaji(no_anggota);
CREATE INDEX idx_potongan_periode ON potongan_gaji(periode);
CREATE INDEX idx_penarikan_anggota ON penarikan(no_anggota);
CREATE INDEX idx_penarikan_tanggal ON penarikan(tanggal);
CREATE INDEX idx_riwayat_anggota ON riwayat_perubahan(no_anggota);
CREATE INDEX idx_kas_tanggal ON mutasi_kas(tanggal);
CREATE INDEX idx_masuk_anggota ON dokumen_masuk(no_anggota);
CREATE INDEX idx_keluar_anggota ON dokumen_keluaran(no_anggota);
