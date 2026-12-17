const bcrypt = require('bcryptjs');
const { withTransaction } = require('../config/db');

async function seedUsersAndParams(conn) {
  const hash = await bcrypt.hash('Password123!', 10);

  const users = [
    [1, 'Muhammad Riyad Anwari', 'pengurus.riyad', hash, 'PENGURUS', 1],
    [2, 'Zaky Habib Zeneti', 'manajer.zaky', hash, 'MANAJER', 1],
  ];
  for (const [id_user, nama, username, password_hash, peran, aktif] of users) {
    const [existing] = await conn.query('SELECT id_user FROM pengguna WHERE id_user = ?', [id_user]);
    if (existing.length > 0) {
      await conn.query(
        'UPDATE pengguna SET nama = ?, username = ?, password_hash = ?, peran = ?, aktif = ? WHERE id_user = ?',
        [nama, username, password_hash, peran, aktif, id_user]
      );
    } else {
      await conn.query(
        'INSERT INTO pengguna (id_user, nama, username, password_hash, peran, aktif) VALUES (?, ?, ?, ?, ?, ?)',
        [id_user, nama, username, password_hash, peran, aktif]
      );
    }
  }

  const params = [
    ['NAMA_KOPERASI', 'Koperasi Simpan Pinjam Karyawan PT ABC', 'Nama resmi koperasi pada kop dokumen dan aplikasi', 0, 2],
    ['SIMPANAN_POKOK', '100000', 'Besaran simpanan pokok saat aktivasi anggota baru (Rp)', 0, 2],
    ['SIMPANAN_WAJIB', '50000', 'Besaran simpanan wajib bulanan per anggota aktif (Rp)', 0, 2],
    ['JASA_PINJAMAN_PERSEN', '1.00', 'Persentase jasa pinjaman per bulan dari jumlah disetujui (%)', 0, 2],
    ['ALAMAT_KOPERASI', 'Jl. Contoh No. 123, Padang, Sumatera Barat', '[Perlu konfirmasi] Alamat resmi kantor koperasi pada kop dokumen', 1, 2],
    ['TELP_KOPERASI', '(0751) 000000', '[Perlu konfirmasi] Nomor telepon resmi kantor koperasi', 1, 2],
    ['MAKS_RASIO_POTONGAN_PERSEN', '35', '[Perlu konfirmasi] Batas acuan rasio potongan gaji untuk rekomendasi kelayakan pinjaman (%)', 1, 2],
    ['MASA_BERLAKU_KTA_TAHUN', '3', '[Perlu konfirmasi] Lama masa berlaku Kartu Tanda Anggota dalam tahun', 1, 2],
  ];

  for (const [kode, nilai, ket, konf, uid] of params) {
    const [existing] = await conn.query('SELECT kode_parameter FROM parameter_koperasi WHERE kode_parameter = ?', [kode]);
    if (existing.length > 0) {
      await conn.query(
        'UPDATE parameter_koperasi SET nilai = ?, keterangan = ?, perlu_konfirmasi = ?, diubah_oleh = ? WHERE kode_parameter = ?',
        [nilai, ket, konf, uid, kode]
      );
    } else {
      await conn.query(
        'INSERT INTO parameter_koperasi (kode_parameter, nilai, keterangan, perlu_konfirmasi, diubah_oleh) VALUES (?, ?, ?, ?, ?)',
        [kode, nilai, ket, konf, uid]
      );
    }
  }
}

async function clearDemoRows(conn) {
  await conn.query('DELETE FROM dokumen_keluaran WHERE is_demo = 1');
  await conn.query('DELETE FROM dokumen_masuk WHERE is_demo = 1');
  await conn.query('DELETE FROM mutasi_kas WHERE is_demo = 1');
  await conn.query('DELETE FROM riwayat_perubahan WHERE is_demo = 1');
  await conn.query('DELETE FROM penarikan WHERE is_demo = 1');
  await conn.query('DELETE FROM pembayaran_angsuran WHERE is_demo = 1');
  await conn.query('DELETE FROM transaksi_simpanan WHERE is_demo = 1');
  await conn.query('DELETE FROM potongan_gaji WHERE is_demo = 1');
  await conn.query(
    'DELETE FROM jadwal_angsuran WHERE id_pinjaman IN (SELECT id_pinjaman FROM pinjaman WHERE is_demo = 1)'
  );
  await conn.query('DELETE FROM pinjaman WHERE is_demo = 1');
  await conn.query('DELETE FROM anggota WHERE is_demo = 1');
}

async function seedDemoData(conn) {
  await seedUsersAndParams(conn);
  await clearDemoRows(conn);

  // 1. Anggota DEMO (5 anggota kelompok: 4 AKTIF + 1 TERDAFTAR untuk uji aktivasi simpanan pokok)
  const members = [
    ['64362723', '1371011205920001', 'Muhammad Vicky Amanullah', 'Padang', '2002-05-12', 'Produksi', 'Jl. Melati No. 12, Padang', '081234567801', '2025-08-02', '2025-08-02', '2028-08-02', 'AKTIF', 1],
    ['64362724', '1371024508940002', 'Rahul', 'Bukittinggi', '2002-08-05', 'Keuangan', 'Jl. Mawar No. 8, Padang', '081234567802', '2025-08-10', '2025-08-10', '2028-08-10', 'AKTIF', 1],
    ['64362725', '1371031503910003', 'Heru', 'Pariaman', '2001-03-15', 'Logistik', 'Jl. Anggrek No. 21, Padang', '081234567803', '2025-09-01', '2025-09-01', '2028-09-01', 'AKTIF', 1],
    ['64362726', '1371045211950004', 'Muhammad Riyad Anwari', 'Padang', '2002-11-12', 'SDM / Personalia', 'Jl. Kenanga No. 5, Padang', '081234567804', '2025-09-15', '2025-09-15', '2028-09-15', 'AKTIF', 1],
    ['64362727', '1371052007890005', 'Zaky Habib Zeneti', 'Padang', '2002-07-20', 'Marketing', 'Jl. Dahlia No. 14, Padang', '081234567805', '2026-12-10', '2026-12-10', '2029-12-10', 'TERDAFTAR', 0],
  ];

  for (const m of members) {
    await conn.query(
      `INSERT INTO anggota (no_anggota, nik, nama, tempat_lahir, tgl_lahir, bagian, alamat, no_hp, tgl_daftar, berlaku_dari, berlaku_sampai, status, pokok_lunas, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      m
    );
    await conn.query(
      `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, is_demo)
       VALUES (?, 'Formulir Pendaftaran Anggota Baru', ?, ?, 'KTP, Pas Foto 3x4, Slip Gaji', 'LENGKAP', 1, TRUE)`,
      [m[0], `FP-${m[0]}`, m[8]]
    );
  }

  const kasEvents = [];

  // 2. Simpanan Pokok (4 anggota aktif = Rp 400.000)
  const pokokList = [
    ['64362723', '2025-08-02', 'TUNAI', 'BSP/2025/08/001'],
    ['64362724', '2025-08-10', 'TRANSFER', 'BSP/2025/08/002'],
    ['64362725', '2025-09-01', 'TUNAI', 'BSP/2025/09/001'],
    ['64362726', '2025-09-15', 'TRANSFER', 'BSP/2025/09/002'],
  ];

  for (const [noAnggota, tgl, cara, noBukti] of pokokList) {
    const [res] = await conn.query(
      `INSERT INTO transaksi_simpanan (no_anggota, jenis, sumber, cara_setor, tanggal, jumlah, saldo_sesudah, dicatat_oleh, no_bukti, is_demo)
       VALUES (?, 'POKOK', 'LANGSUNG', ?, ?, 100000, 100000, 1, ?, TRUE)`,
      [noAnggota, cara, tgl, noBukti]
    );
    await conn.query(
      `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
       VALUES (?, 'Bukti Setoran Simpanan Pokok', ?, ?, 'Slip Setoran Simpanan Pokok', 'SESUAI', 1, ?, TRUE)`,
      [noAnggota, `DM-${noBukti}`, tgl, res.insertId]
    );
    await conn.query(
      `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
       VALUES (?, 'Kuitansi Simpanan Pokok', ?, ?, 'ANGGOTA', 'N', ?, 'DISETUJUI', 2, ?, TRUE)`,
      [noAnggota, noBukti, tgl, res.insertId, tgl]
    );
    kasEvents.push({ tanggal: tgl, arah: 'MASUK', jumlah: 100000, jenis_sumber: 'SIMPANAN', id_sumber: res.insertId, ket: `Simpanan Pokok ${noAnggota}` });
  }

  // 3. Simpanan Sukarela (setoran + penarikan)
  const sukarelaList = [
    ['64362723', '2026-08-15', 'TUNAI', 1250000, 1250000, 'BSS/2026/08/001'],
    ['64362724', '2026-09-10', 'TRANSFER', 1800000, 1800000, 'BSS/2026/09/001'],
    ['64362725', '2026-09-20', 'TRANSFER', 1500000, 1500000, 'BSS/2026/09/002'],
    ['64362726', '2026-10-12', 'TUNAI', 1350000, 1350000, 'BSS/2026/10/001'],
  ];

  for (const [noAnggota, tgl, cara, jumlah, saldo, noBukti] of sukarelaList) {
    const [res] = await conn.query(
      `INSERT INTO transaksi_simpanan (no_anggota, jenis, sumber, cara_setor, tanggal, jumlah, saldo_sesudah, dicatat_oleh, no_bukti, is_demo)
       VALUES (?, 'SUKARELA', 'LANGSUNG', ?, ?, ?, ?, 1, ?, TRUE)`,
      [noAnggota, cara, tgl, jumlah, saldo, noBukti]
    );
    await conn.query(
      `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
       VALUES (?, 'Bukti Setoran Simpanan Sukarela', ?, ?, 'Slip Setoran Simpanan Sukarela', 'SESUAI', 1, ?, TRUE)`,
      [noAnggota, `DM-${noBukti}`, tgl, res.insertId]
    );
    await conn.query(
      `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
       VALUES (?, 'Kuitansi Simpanan Sukarela', ?, ?, 'ANGGOTA', 'N', ?, 'DISETUJUI', 2, ?, TRUE)`,
      [noAnggota, noBukti, tgl, res.insertId, tgl]
    );
    kasEvents.push({ tanggal: tgl, arah: 'MASUK', jumlah, jenis_sumber: 'SIMPANAN', id_sumber: res.insertId, ket: `Simpanan Sukarela ${noAnggota}` });
  }

  // Penarikan Sukarela Rahul 2026-11-20 Rp 150.000
  const [resTarik] = await conn.query(
    `INSERT INTO penarikan (no_anggota, jenis, tanggal, jumlah, saldo_sebelum, saldo_sesudah, no_bukti, dicatat_oleh, is_demo)
     VALUES ('64362724', 'SUKARELA', '2026-11-20', 150000, 1800000, 1650000, 'BT/2026/11/001', 1, TRUE)`
  );
  await conn.query(
    `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
     VALUES ('64362724', 'Formulir Penarikan Simpanan', 'DM-BT/2026/11/001', '2026-11-20', 'Kartu Anggota & Formulir Penarikan', 'LENGKAP', 1, ?, TRUE)`,
    [resTarik.insertId]
  );
  await conn.query(
    `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
     VALUES ('64362724', 'Bukti Penarikan Simpanan', 'BT/2026/11/001', '2026-11-20', 'ANGGOTA', 'N', ?, 'DISETUJUI', 2, '2026-11-20', TRUE)`,
    [resTarik.insertId]
  );
  kasEvents.push({ tanggal: '2026-11-20', arah: 'KELUAR', jumlah: 150000, jenis_sumber: 'PENARIKAN', id_sumber: resTarik.insertId, ket: 'Penarikan Sukarela Rahul' });

  // 4. Pinjaman DEMO (4 pinjaman: 1 LUNAS, 2 CAIR, 1 DIAJUKAN)
  // 4a. Heru LUNAS (Juni - September 2026)
  const [resPinjHeru] = await conn.query(
    `INSERT INTO pinjaman (
       no_anggota, tgl_ajuan, jumlah_ajuan, jangka_bulan, keperluan, gaji_saat_ajuan,
       tgl_analisis, rasio_potongan, jasa_persen, rekomendasi, no_rekomendasi, dicatat_oleh,
       keputusan, tgl_keputusan, no_sk, diputuskan_oleh, jumlah_disetujui, no_perjanjian,
       cara_bayar, tgl_cair, no_bukti_cair, sisa_pinjaman, status, is_demo
     ) VALUES (
       '64362725', '2026-06-05', 1500000, 3, 'Kebutuhan Keluarga', 5000000,
       '2026-06-06', 11.30, 1.00, 'LAYAK', 'RK/2026/06/001', 1,
       'SETUJU', '2026-06-08', 'SK/2026/06/001', 2, 1500000, 'SP/2026/06/001',
       'LANGSUNG', '2026-06-10', 'BC/2026/06/001', 0, 'LUNAS', TRUE
     )`
  );
  const idPinjHeru = resPinjHeru.insertId;
  const heruDueDates = ['2026-07-10', '2026-08-10', '2026-09-10'];
  let sisaHeru = 1545000;
  for (let i = 0; i < 3; i++) {
    const [resJ] = await conn.query(
      `INSERT INTO jadwal_angsuran (id_pinjaman, angsuran_ke, jatuh_tempo, pokok, jasa, status)
       VALUES (?, ?, ?, 500000, 15000, 'LUNAS')`,
      [idPinjHeru, i + 1, heruDueDates[i]]
    );
    sisaHeru -= 515000;
    const [resB] = await conn.query(
      `INSERT INTO pembayaran_angsuran (id_jadwal, tgl_bayar, jumlah, sisa_sesudah, sumber, no_kuitansi, dicatat_oleh, is_demo)
       VALUES (?, ?, 515000, ?, 'LANGSUNG', ?, 1, TRUE)`,
      [resJ.insertId, heruDueDates[i], sisaHeru, `KA/2026/0${7 + i}/001`]
    );
    kasEvents.push({ tanggal: heruDueDates[i], arah: 'MASUK', jumlah: 515000, jenis_sumber: 'ANGSURAN', id_sumber: resB.insertId, ket: `Angsuran ${i + 1} Heru` });
  }
  kasEvents.push({ tanggal: '2026-06-10', arah: 'KELUAR', jumlah: 1500000, jenis_sumber: 'PENCAIRAN', id_sumber: idPinjHeru, ket: 'Pencairan Pinjaman Heru' });

  // 4b. Muhammad Vicky Amanullah CAIR (November 2026, Rp 5.000.000, 10 bln, angsuran ke-1 lunas Des 2026)
  const [resPinjVicky] = await conn.query(
    `INSERT INTO pinjaman (
       no_anggota, tgl_ajuan, jumlah_ajuan, jangka_bulan, keperluan, gaji_saat_ajuan,
       tgl_analisis, rasio_potongan, jasa_persen, rekomendasi, no_rekomendasi, dicatat_oleh,
       keputusan, tgl_keputusan, no_sk, diputuskan_oleh, jumlah_disetujui, no_perjanjian,
       cara_bayar, tgl_cair, no_bukti_cair, sisa_pinjaman, status, is_demo
     ) VALUES (
       '64362723', '2026-11-20', 5000000, 10, 'Renovasi Rumah', 4500000,
       '2026-11-20', 13.33, 1.00, 'LAYAK', 'RK/2026/11/001', 1,
       'SETUJU', '2026-11-22', 'SK/2026/11/001', 2, 5000000, 'SP/2026/11/001',
       'POTONG_GAJI', '2026-11-25', 'BC/2026/11/001', 4950000, 'CAIR', TRUE
     )`
  );
  const idPinjVicky = resPinjVicky.insertId;
  const vickyJadwalIds = [];
  for (let ke = 1; ke <= 10; ke++) {
    const dt = new Date(Date.UTC(2026, 11 + (ke - 1), 25));
    const iso = dt.toISOString().slice(0, 10);
    const [resJ] = await conn.query(
      `INSERT INTO jadwal_angsuran (id_pinjaman, angsuran_ke, jatuh_tempo, pokok, jasa, status)
       VALUES (?, ?, ?, 500000, 50000, ?)`,
      [idPinjVicky, ke, iso, ke === 1 ? 'LUNAS' : 'BELUM']
    );
    vickyJadwalIds.push(resJ.insertId);
  }
  kasEvents.push({ tanggal: '2026-11-25', arah: 'KELUAR', jumlah: 5000000, jenis_sumber: 'PENCAIRAN', id_sumber: idPinjVicky, ket: 'Pencairan Pinjaman Muhammad Vicky Amanullah' });

  // 4c. Muhammad Riyad Anwari CAIR (November 2026, Rp 3.000.000, 10 bln, angsuran ke-1 lunas Des 2026)
  const [resPinjRiyad] = await conn.query(
    `INSERT INTO pinjaman (
       no_anggota, tgl_ajuan, jumlah_ajuan, jangka_bulan, keperluan, gaji_saat_ajuan,
       tgl_analisis, rasio_potongan, jasa_persen, rekomendasi, no_rekomendasi, dicatat_oleh,
       keputusan, tgl_keputusan, no_sk, diputuskan_oleh, jumlah_disetujui, no_perjanjian,
       cara_bayar, tgl_cair, no_bukti_cair, sisa_pinjaman, status, is_demo
     ) VALUES (
       '64362726', '2026-11-21', 3000000, 10, 'Biaya Pendidikan', 4200000,
       '2026-11-21', 9.05, 1.00, 'LAYAK', 'RK/2026/11/002', 1,
       'SETUJU', '2026-11-23', 'SK/2026/11/002', 2, 3000000, 'SP/2026/11/002',
       'POTONG_GAJI', '2026-11-26', 'BC/2026/11/002', 2970000, 'CAIR', TRUE
     )`
  );
  const idPinjRiyad = resPinjRiyad.insertId;
  const riyadJadwalIds = [];
  for (let ke = 1; ke <= 10; ke++) {
    const dt = new Date(Date.UTC(2026, 11 + (ke - 1), 26));
    const iso = dt.toISOString().slice(0, 10);
    const [resJ] = await conn.query(
      `INSERT INTO jadwal_angsuran (id_pinjaman, angsuran_ke, jatuh_tempo, pokok, jasa, status)
       VALUES (?, ?, ?, 300000, 30000, ?)`,
      [idPinjRiyad, ke, iso, ke === 1 ? 'LUNAS' : 'BELUM']
    );
    riyadJadwalIds.push(resJ.insertId);
  }
  kasEvents.push({ tanggal: '2026-11-26', arah: 'KELUAR', jumlah: 3000000, jenis_sumber: 'PENCAIRAN', id_sumber: idPinjRiyad, ket: 'Pencairan Pinjaman Muhammad Riyad Anwari' });

  // 4d. Heru DIAJUKAN (menunggu keputusan Manajer Zaky Habib Zeneti)
  const [resPinjHeruAjuan] = await conn.query(
    `INSERT INTO pinjaman (
       no_anggota, tgl_ajuan, jumlah_ajuan, jangka_bulan, keperluan, gaji_saat_ajuan,
       tgl_analisis, rasio_potongan, jasa_persen, rekomendasi, no_rekomendasi, dicatat_oleh,
       cara_bayar, sisa_pinjaman, status, is_demo
     ) VALUES (
       '64362725', '2026-12-10', 2000000, 10, 'Perbaikan Kendaraan', 4000000,
       '2026-12-11', 6.75, 1.00, 'LAYAK', 'RK/2026/12/001', 1,
       'POTONG_GAJI', 0, 'DIAJUKAN', TRUE
     )`
  );

  // Dokumen masuk & keluaran pinjaman
  await conn.query(
    `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
     VALUES
       ('64362723', 'Formulir Pengajuan Pinjaman', 'FPJ/2026/11/001', '2026-11-20', 'Kartu Anggota, Slip Gaji Nov 2026', 'LENGKAP', 1, ?, TRUE),
       ('64362726', 'Formulir Pengajuan Pinjaman', 'FPJ/2026/11/002', '2026-11-21', 'Kartu Anggota, Slip Gaji Nov 2026', 'LENGKAP', 1, ?, TRUE),
       ('64362725', 'Formulir Pengajuan Pinjaman', 'FPJ/2026/12/001', '2026-12-10', 'Kartu Anggota, Slip Gaji Des 2026', 'LENGKAP', 1, ?, TRUE)`,
    [idPinjVicky, idPinjRiyad, resPinjHeruAjuan.insertId]
  );

  await conn.query(
    `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
     VALUES
       ('64362723', 'Rekomendasi Pinjaman', 'RK/2026/11/001', '2026-11-20', 'MANAJER', 'N', ?, 'DISETUJUI', 2, '2026-11-22', TRUE),
       ('64362723', 'Surat Keputusan Pinjaman', 'SK/2026/11/001', '2026-11-22', 'ANGGOTA', 'N', ?, 'DISETUJUI', 2, '2026-11-22', TRUE),
       ('64362723', 'Bukti Pencairan & Jadwal Angsuran', 'BC/2026/11/001', '2026-11-25', 'ANGGOTA', 'N', ?, 'DISETUJUI', 2, '2026-11-25', TRUE),
       ('64362726', 'Bukti Pencairan & Jadwal Angsuran', 'BC/2026/11/002', '2026-11-26', 'ANGGOTA', 'N', ?, 'DISETUJUI', 2, '2026-11-26', TRUE)`,
    [idPinjVicky, idPinjVicky, idPinjVicky, idPinjRiyad]
  );

  // 5. Potongan Gaji Bulanan & Simpanan Wajib (Agustus 2025 s/d Desember 2026)
  const memberStartPeriod = {
    '64362723': '2025-08',
    '64362724': '2025-08',
    '64362725': '2025-09',
    '64362726': '2025-09',
  };

  const periods = [];
  for (let y = 2025; y <= 2026; y++) {
    const mStart = y === 2025 ? 8 : 1;
    const mEnd = 12;
    for (let m = mStart; m <= mEnd; m++) {
      periods.push(`${y}-${String(m).padStart(2, '0')}`);
    }
  }

  const runningWajib = { '64362723': 0, '64362724': 0, '64362725': 0, '64362726': 0 };
  let bpwSeq = 1;
  for (const period of periods) {
    const tglKirim = `${period}-20`;
    const tglPotong = `${period}-25`;
    const tglHasil = `${period}-26`;

    for (const noAnggota of Object.keys(memberStartPeriod)) {
      if (period < memberStartPeriod[noAnggota]) continue;
      let angsuran = 0;
      if (period === '2026-12' && noAnggota === '64362723') angsuran = 550000;
      if (period === '2026-12' && noAnggota === '64362726') angsuran = 330000;
      const wajib = 50000;
      const total = wajib + angsuran;

      const [resPot] = await conn.query(
        `INSERT INTO potongan_gaji (no_anggota, periode, wajib, angsuran, total, tgl_kirim, tgl_hasil, tgl_potong, status, dicatat_oleh, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SELESAI', 1, TRUE)`,
        [noAnggota, period, wajib, angsuran, total, tglKirim, tglHasil, tglPotong]
      );
      const idPot = resPot.insertId;
      runningWajib[noAnggota] += wajib;

      const bpwNo = `BPW/${period.replace('-', '/')}/${String(bpwSeq++).padStart(3, '0')}`;
      const [resWajib] = await conn.query(
        `INSERT INTO transaksi_simpanan (no_anggota, id_potongan, jenis, sumber, tanggal, jumlah, saldo_sesudah, dicatat_oleh, no_bukti, is_demo)
         VALUES (?, ?, 'WAJIB', 'POTONG_GAJI', ?, ?, ?, 1, ?, TRUE)`,
        [noAnggota, idPot, tglPotong, wajib, runningWajib[noAnggota], bpwNo]
      );
      kasEvents.push({ tanggal: tglPotong, arah: 'MASUK', jumlah: wajib, jenis_sumber: 'SIMPANAN', id_sumber: resWajib.insertId, ket: `Simpanan Wajib ${period} (${noAnggota})` });

      if (period === '2026-12' && noAnggota === '64362723') {
        const [resB] = await conn.query(
          `INSERT INTO pembayaran_angsuran (id_jadwal, id_potongan, tgl_bayar, jumlah, sisa_sesudah, sumber, no_kuitansi, dicatat_oleh, is_demo)
           VALUES (?, ?, ?, 550000, 4950000, 'POTONG_GAJI', 'BPC/2026/12/001', 1, TRUE)`,
          [vickyJadwalIds[0], idPot, tglPotong]
        );
        kasEvents.push({ tanggal: tglPotong, arah: 'MASUK', jumlah: 550000, jenis_sumber: 'ANGSURAN', id_sumber: resB.insertId, ket: 'Potong Gaji Angsuran ke-1 Muhammad Vicky Amanullah' });
      }
      if (period === '2026-12' && noAnggota === '64362726') {
        const [resB] = await conn.query(
          `INSERT INTO pembayaran_angsuran (id_jadwal, id_potongan, tgl_bayar, jumlah, sisa_sesudah, sumber, no_kuitansi, dicatat_oleh, is_demo)
           VALUES (?, ?, ?, 330000, 2970000, 'POTONG_GAJI', 'BPC/2026/12/002', 1, TRUE)`,
          [riyadJadwalIds[0], idPot, tglPotong]
        );
        kasEvents.push({ tanggal: tglPotong, arah: 'MASUK', jumlah: 330000, jenis_sumber: 'ANGSURAN', id_sumber: resB.insertId, ket: 'Potong Gaji Angsuran ke-1 Muhammad Riyad Anwari' });
      }
    }
  }

  // 6. Riwayat Perubahan Data Anggota
  await conn.query(
    `INSERT INTO riwayat_perubahan (no_anggota, tanggal, nama_field, nilai_lama, nilai_baru, alasan, dokumen_pendukung, no_bukti, dicatat_oleh, is_demo)
     VALUES ('64362723', '2026-11-28', 'alamat', 'Jl. Veteran No. 4, Padang', 'Jl. Melati No. 12, Padang', 'Pindah domisili keluarga', 'Surat Keterangan Domisili RT 03', 'BK/2026/11/001', 1, TRUE)`
  );
  await conn.query(
    `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, is_demo)
     VALUES ('64362723', 'Formulir Perubahan Data Anggota', 'FPD/2026/11/001', '2026-11-28', 'Surat Keterangan Domisili RT 03 & KTP', 'LENGKAP', 1, TRUE)`
  );
  await conn.query(
    `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, periode, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
     VALUES ('64362723', 'Bukti Konfirmasi Perubahan Data', 'BK/2026/11/001', '2026-11-28', 'ANGGOTA', 'N', '2026-11', 'DISETUJUI', 2, '2026-11-28', TRUE)`
  );

  // 7. Laporan Operasional ke Manajer
  await conn.query(
    `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, periode, status_persetujuan, disetujui_oleh, tgl_persetujuan, is_demo)
     VALUES
       (NULL, 'Laporan Perubahan Data Anggota', 'LAP-PDA/2026/11/001', '2026-11-30', 'MANAJER', 'C', '2026-11', 'DISETUJUI', 2, '2026-12-01', TRUE),
       (NULL, 'Laporan Saldo Koperasi', 'LAP-SK/2026/12/001', '2026-12-28', 'MANAJER', 'C', '2026-12', 'MENUNGGU', NULL, NULL, TRUE),
       (NULL, 'Laporan Angsuran', 'LAP-ANG/2026/12/001', '2026-12-28', 'MANAJER', 'C', '2026-12', 'MENUNGGU', NULL, NULL, TRUE)`
  );

  // 8. Urutkan seluruh event kas berdasarkan tanggal lalu masukkan ke mutasi_kas secara berurutan
  kasEvents.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  let saldoKas = 0;
  for (const ev of kasEvents) {
    if (ev.arah === 'MASUK') saldoKas += ev.jumlah;
    else saldoKas -= ev.jumlah;
    if (saldoKas < 0) {
      throw new Error(`Saldo kas menjadi negatif pada ${ev.tanggal} (${ev.ket}): ${saldoKas}`);
    }
    await conn.query(
      `INSERT INTO mutasi_kas (tanggal, arah, jumlah, saldo_kas, jenis_sumber, id_sumber, dicatat_oleh, keterangan, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, TRUE)`,
      [ev.tanggal, ev.arah, ev.jumlah, saldoKas, ev.jenis_sumber, ev.id_sumber, ev.ket]
    );
  }

  return { saldoKas, totalKasEvents: kasEvents.length };
}

async function runSeed() {
  return withTransaction(async (conn) => {
    return await seedDemoData(conn);
  });
}

if (require.main === module) {
  runSeed()
    .then((res) => {
      console.log('Data DEMO berhasil diisi:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Gagal mengisi data DEMO:', err);
      process.exit(1);
    });
}

module.exports = { seedDemoData, runSeed, seedUsersAndParams, clearDemoRows };
