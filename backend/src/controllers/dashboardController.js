const { pool } = require('../config/db');
const { getSaldoKas } = require('../services/kasService');

async function getSavingsSummary(conn) {
  const [setorRows] = await conn.query(
    'SELECT jenis, COALESCE(SUM(jumlah), 0) AS total FROM transaksi_simpanan GROUP BY jenis'
  );
  const [tarikRows] = await conn.query(
    'SELECT jenis, COALESCE(SUM(jumlah), 0) AS total FROM penarikan GROUP BY jenis'
  );

  const map = { POKOK: 0, WAJIB: 0, SUKARELA: 0 };
  for (const r of setorRows) map[r.jenis] += Number(r.total);
  for (const r of tarikRows) map[r.jenis] -= Number(r.total);

  return {
    pokok: Math.max(0, map.POKOK),
    wajib: Math.max(0, map.WAJIB),
    sukarela: Math.max(0, map.SUKARELA),
    total: Math.max(0, map.POKOK + map.WAJIB + map.SUKARELA),
  };
}

async function getRegisterStats(conn) {
  const [[r1]] = await conn.query('SELECT COUNT(*) AS c FROM anggota');
  const [[r2]] = await conn.query("SELECT COUNT(*) AS c FROM transaksi_simpanan WHERE jenis = 'POKOK'");
  const [[r3]] = await conn.query("SELECT COUNT(*) AS c FROM transaksi_simpanan WHERE jenis = 'SUKARELA'");
  const [[r4]] = await conn.query('SELECT COUNT(*) AS c FROM pinjaman');
  const [[r5w]] = await conn.query("SELECT COUNT(*) AS c FROM transaksi_simpanan WHERE jenis = 'WAJIB'");
  const [[r5a]] = await conn.query('SELECT COUNT(*) AS c FROM pembayaran_angsuran');
  const [[r6]] = await conn.query('SELECT COUNT(*) AS c FROM penarikan');
  const [[r7]] = await conn.query('SELECT COUNT(*) AS c FROM riwayat_perubahan');
  const [[dm]] = await conn.query("SELECT COUNT(*) AS c FROM dokumen_masuk WHERE hasil_periksa IN ('LENGKAP', 'SESUAI')");
  const [[dk]] = await conn.query('SELECT COUNT(*) AS c FROM dokumen_keluaran');
  const [[mk]] = await conn.query('SELECT COUNT(*) AS c FROM mutasi_kas');

  const latestPeriod = new Date().toISOString().slice(0, 7);
  const [[aktifCount]] = await conn.query("SELECT COUNT(*) AS c FROM anggota WHERE status = 'AKTIF'");
  const [[sudahWajib]] = await conn.query(
    `SELECT COUNT(DISTINCT ts.no_anggota) AS c
     FROM transaksi_simpanan ts
     INNER JOIN anggota a ON ts.no_anggota = a.no_anggota
     WHERE a.status = 'AKTIF' AND ts.jenis = 'WAJIB' AND DATE_FORMAT(ts.tanggal, '%Y-%m') = ?`,
    [latestPeriod]
  );

  return {
    r1_anggota: Number(r1.c || 0),
    r2_pokok: Number(r2.c || 0),
    r3_sukarela: Number(r3.c || 0),
    r4_pinjaman: Number(r4.c || 0),
    r5_wajib_angsuran: Number(r5w.c || 0) + Number(r5a.c || 0),
    r6_penarikan: Number(r6.c || 0),
    r7_perubahan: Number(r7.c || 0),
    dokumen_terverifikasi: Number(dm.c || 0),
    dokumen_keluaran: Number(dk.c || 0),
    mutasi_kas: Number(mk.c || 0),
    periode_cek_wajib: latestPeriod,
    anggota_aktif: Number(aktifCount.c || 0),
    wajib_tercatat_bulan_ini: Number(sudahWajib.c || 0),
  };
}

async function dashboardPengurus(req, res) {
  try {
    const [memberStats] = await pool.query(`
      SELECT
        COUNT(*) AS total,
        SUM(status = 'AKTIF') AS aktif,
        SUM(status = 'TERDAFTAR') AS terdaftar,
        SUM(status = 'NONAKTIF') AS nonaktif
      FROM anggota
    `);

    const simpanan = await getSavingsSummary(pool);

    const [loanStats] = await pool.query(`
      SELECT
        SUM(status = 'CAIR') AS pinjaman_aktif,
        SUM(status = 'DIAJUKAN') AS menunggu_keputusan,
        COALESCE(SUM(CASE WHEN status = 'CAIR' THEN sisa_pinjaman ELSE 0 END), 0) AS total_sisa_pinjaman,
        COALESCE(SUM(CASE WHEN status = 'CAIR' THEN jumlah_disetujui ELSE 0 END), 0) AS total_pokok_aktif
      FROM pinjaman
    `);

    const [angsuranBerjalan] = await pool.query(`
      SELECT COUNT(*) AS belum_lunas, COALESCE(SUM(pokok + jasa), 0) AS nominal_berjalan
      FROM jadwal_angsuran j
      INNER JOIN pinjaman p ON j.id_pinjaman = p.id_pinjaman
      WHERE p.status = 'CAIR' AND j.status = 'BELUM'
    `);

    const [pengajuanTerbaru] = await pool.query(`
      SELECT p.id_pinjaman, p.no_anggota, a.nama, a.bagian, p.tgl_ajuan, p.jumlah_ajuan,
             p.jangka_bulan, p.rekomendasi, p.no_rekomendasi, p.status, p.is_demo
      FROM pinjaman p
      INNER JOIN anggota a ON p.no_anggota = a.no_anggota
      ORDER BY p.tgl_ajuan DESC, p.id_pinjaman DESC
      LIMIT 5
    `);

    // Gabungan aktivitas transaksi terbaru (Proses 02-08)
    const [aktivitasTerbaru] = await pool.query(`
      SELECT * FROM (
        SELECT 'SIMPANAN' AS kategori, ts.tanggal, ts.no_bukti AS referensi,
               CONCAT('Setoran simpanan ', LOWER(ts.jenis), ' · ', a.nama) AS judul,
               ts.jumlah AS nominal, '+' AS tanda, ts.is_demo
        FROM transaksi_simpanan ts
        INNER JOIN anggota a ON ts.no_anggota = a.no_anggota
        ORDER BY ts.tanggal DESC, ts.id_simpanan DESC LIMIT 5
      ) u1
      UNION ALL
      SELECT * FROM (
        SELECT 'PENARIKAN' AS kategori, p.tanggal, p.no_bukti AS referensi,
               CONCAT('Penarikan simpanan ', LOWER(p.jenis), ' · ', a.nama) AS judul,
               p.jumlah AS nominal, '-' AS tanda, p.is_demo
        FROM penarikan p
        INNER JOIN anggota a ON p.no_anggota = a.no_anggota
        ORDER BY p.tanggal DESC, p.id_tarik DESC LIMIT 5
      ) u2
      UNION ALL
      SELECT * FROM (
        SELECT 'PINJAMAN' AS kategori, pj.tgl_cair AS tanggal, pj.no_bukti_cair AS referensi,
               CONCAT('Pencairan pinjaman · ', a.nama) AS judul,
               pj.jumlah_disetujui AS nominal, '-' AS tanda, pj.is_demo
        FROM pinjaman pj
        INNER JOIN anggota a ON pj.no_anggota = a.no_anggota
        WHERE pj.tgl_cair IS NOT NULL
        ORDER BY pj.tgl_cair DESC, pj.id_pinjaman DESC LIMIT 5
      ) u3
      UNION ALL
      SELECT * FROM (
        SELECT 'PERUBAHAN' AS kategori, rp.tanggal, rp.no_bukti AS referensi,
               CONCAT('Perubahan ', rp.nama_field, ' · ', a.nama) AS judul,
               0 AS nominal, '' AS tanda, rp.is_demo
        FROM riwayat_perubahan rp
        INNER JOIN anggota a ON rp.no_anggota = a.no_anggota
        ORDER BY rp.tanggal DESC, rp.id_ubah DESC LIMIT 3
      ) u4
      ORDER BY tanggal DESC
      LIMIT 8
    `);

    // Grafik perkembangan simpanan & pinjaman 6 bulan terakhir
    const [chartSimpanan] = await pool.query(`
      SELECT DATE_FORMAT(tanggal, '%Y-%m') AS bulan,
             COALESCE(SUM(jumlah), 0) AS simpanan_masuk
      FROM transaksi_simpanan
      GROUP BY DATE_FORMAT(tanggal, '%Y-%m')
      ORDER BY bulan DESC
      LIMIT 6
    `);

    const [chartPinjaman] = await pool.query(`
      SELECT DATE_FORMAT(tgl_cair, '%Y-%m') AS bulan,
             COALESCE(SUM(jumlah_disetujui), 0) AS pinjaman_cair
      FROM pinjaman
      WHERE tgl_cair IS NOT NULL
      GROUP BY DATE_FORMAT(tgl_cair, '%Y-%m')
    `);

    const [chartAngsuran] = await pool.query(`
      SELECT DATE_FORMAT(tgl_bayar, '%Y-%m') AS bulan,
             COALESCE(SUM(jumlah), 0) AS angsuran_masuk
      FROM pembayaran_angsuran
      GROUP BY DATE_FORMAT(tgl_bayar, '%Y-%m')
    `);

    const pinjMap = Object.fromEntries(chartPinjaman.map((r) => [r.bulan, Number(r.pinjaman_cair)]));
    const angMap = Object.fromEntries(chartAngsuran.map((r) => [r.bulan, Number(r.angsuran_masuk)]));
    const bulanSet = new Set([
      ...chartSimpanan.map((r) => r.bulan),
      ...chartPinjaman.map((r) => r.bulan),
      ...chartAngsuran.map((r) => r.bulan),
    ]);
    const simpMap = Object.fromEntries(chartSimpanan.map((r) => [r.bulan, Number(r.simpanan_masuk)]));
    const grafikPerkembangan = Array.from(bulanSet)
      .sort()
      .slice(-6)
      .map((bulan) => ({
        bulan,
        simpanan: simpMap[bulan] || 0,
        pinjaman: pinjMap[bulan] || 0,
        angsuran: angMap[bulan] || 0,
      }));

    // Info potongan gaji periode terbaru
    const [latestPeriodeRows] = await pool.query(
      'SELECT periode FROM potongan_gaji ORDER BY periode DESC LIMIT 1'
    );
    let potonganTerbaru = null;
    if (latestPeriodeRows.length > 0) {
      const periode = latestPeriodeRows[0].periode;
      const [potSum] = await pool.query(
        `SELECT periode,
                COUNT(*) AS jumlah_anggota,
                COALESCE(SUM(wajib), 0) AS total_wajib,
                COALESCE(SUM(angsuran), 0) AS total_angsuran,
                COALESCE(SUM(total), 0) AS total_potongan,
                MAX(tgl_kirim) AS tgl_kirim,
                MAX(tgl_hasil) AS tgl_hasil,
                MIN(status) AS status
         FROM potongan_gaji
         WHERE periode = ?
         GROUP BY periode`,
        [periode]
      );
      potonganTerbaru = potSum[0] || null;
    }

    // Angsuran jatuh tempo terdekat
    const [jatuhTempo] = await pool.query(`
      SELECT j.id_jadwal, j.angsuran_ke, j.jatuh_tempo, (j.pokok + j.jasa) AS total_tagihan,
             p.id_pinjaman, a.no_anggota, a.nama
      FROM jadwal_angsuran j
      INNER JOIN pinjaman p ON j.id_pinjaman = p.id_pinjaman
      INNER JOIN anggota a ON p.no_anggota = a.no_anggota
      WHERE p.status = 'CAIR' AND j.status = 'BELUM'
      ORDER BY j.jatuh_tempo ASC
      LIMIT 5
    `);

    const saldoKas = await getSaldoKas(pool);
    const registerStats = await getRegisterStats(pool);

    res.json({
      anggota: {
        total: Number(memberStats[0].total || 0),
        aktif: Number(memberStats[0].aktif || 0),
        terdaftar: Number(memberStats[0].terdaftar || 0),
        nonaktif: Number(memberStats[0].nonaktif || 0),
      },
      simpanan,
      pinjaman: {
        aktif: Number(loanStats[0].pinjaman_aktif || 0),
        menunggu_keputusan: Number(loanStats[0].menunggu_keputusan || 0),
        total_sisa_pinjaman: Number(loanStats[0].total_sisa_pinjaman || 0),
        total_pokok_aktif: Number(loanStats[0].total_pokok_aktif || 0),
      },
      angsuran_berjalan: {
        jumlah_jadwal_belum: Number(angsuranBerjalan[0].belum_lunas || 0),
        nominal_berjalan: Number(angsuranBerjalan[0].nominal_berjalan || 0),
      },
      saldo_kas: saldoKas,
      register_stats: registerStats,
      pengajuan_terbaru: pengajuanTerbaru,
      aktivitas_terbaru: aktivitasTerbaru,
      grafik_perkembangan: grafikPerkembangan,
      potongan_terbaru: potonganTerbaru,
      jatuh_tempo: jatuhTempo,
    });
  } catch (err) {
    console.error('Dashboard pengurus error:', err);
    res.status(500).json({ message: 'Gagal memuat dashboard pengurus.' });
  }
}

async function dashboardManajer(req, res) {
  try {
    const [memberStats] = await pool.query(`
      SELECT COUNT(*) AS total, SUM(status='AKTIF') AS aktif, SUM(status='TERDAFTAR') AS terdaftar
      FROM anggota
    `);

    const simpanan = await getSavingsSummary(pool);
    const saldoKas = await getSaldoKas(pool);

    const [loanStats] = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('CAIR', 'LUNAS') THEN jumlah_disetujui ELSE 0 END), 0) AS total_dicairkan,
        COALESCE(SUM(CASE WHEN status = 'CAIR' THEN jumlah_disetujui ELSE 0 END), 0) AS total_pinjaman_aktif,
        COALESCE(SUM(CASE WHEN status = 'CAIR' THEN sisa_pinjaman ELSE 0 END), 0) AS total_sisa_pinjaman,
        SUM(status = 'CAIR') AS jumlah_cair,
        SUM(status = 'DIAJUKAN') AS jumlah_menunggu
      FROM pinjaman
    `);

    const [pengajuanMenunggu] = await pool.query(`
      SELECT p.id_pinjaman, p.no_anggota, a.nama, a.bagian, p.tgl_ajuan, p.jumlah_ajuan,
             p.jangka_bulan, p.keperluan, p.gaji_saat_ajuan, p.rasio_potongan,
             p.jasa_persen, p.rekomendasi, p.no_rekomendasi, p.cara_bayar, p.is_demo
      FROM pinjaman p
      INNER JOIN anggota a ON p.no_anggota = a.no_anggota
      WHERE p.status = 'DIAJUKAN'
      ORDER BY p.tgl_ajuan ASC
    `);

    const [ringkasanAngsuran] = await pool.query(`
      SELECT
        COALESCE(SUM(jumlah), 0) AS total_terbayar,
        COALESCE(SUM(CASE WHEN sumber = 'POTONG_GAJI' THEN jumlah ELSE 0 END), 0) AS melalui_potong_gaji,
        COALESCE(SUM(CASE WHEN sumber = 'LANGSUNG' THEN jumlah ELSE 0 END), 0) AS melalui_langsung,
        COUNT(*) AS jumlah_transaksi
      FROM pembayaran_angsuran
    `);

    const [latestPeriodeRows] = await pool.query(
      'SELECT periode FROM potongan_gaji ORDER BY periode DESC LIMIT 1'
    );
    let ringkasanPotongan = null;
    if (latestPeriodeRows.length > 0) {
      const periode = latestPeriodeRows[0].periode;
      const [potRows] = await pool.query(
        `SELECT periode,
                COUNT(*) AS jumlah_anggota,
                COALESCE(SUM(wajib), 0) AS wajib,
                COALESCE(SUM(angsuran), 0) AS angsuran,
                COALESCE(SUM(total), 0) AS total,
                MIN(status) AS status
         FROM potongan_gaji
         WHERE periode = ?
         GROUP BY periode`,
        [periode]
      );
      ringkasanPotongan = potRows[0] || null;
    }

    const [laporanTerbaru] = await pool.query(`
      SELECT d.id_dokumen, d.jenis_dokumen, d.no_dokumen, d.tanggal, d.periode,
             d.status_persetujuan, d.tgl_persetujuan, d.catatan_manajer, d.is_demo
      FROM dokumen_keluaran d
      WHERE d.tujuan = 'MANAJER'
      ORDER BY CASE WHEN d.status_persetujuan = 'MENUNGGU' THEN 0 ELSE 1 END, d.tanggal DESC, d.id_dokumen DESC
      LIMIT 6
    `);

    const registerStats = await getRegisterStats(pool);

    res.json({
      anggota: {
        total: Number(memberStats[0].total || 0),
        aktif: Number(memberStats[0].aktif || 0),
        terdaftar: Number(memberStats[0].terdaftar || 0),
      },
      simpanan,
      komposisi_simpanan: [
        { name: 'Simpanan Pokok', value: simpanan.pokok },
        { name: 'Simpanan Wajib', value: simpanan.wajib },
        { name: 'Simpanan Sukarela', value: simpanan.sukarela },
      ],
      saldo_kas: saldoKas,
      register_stats: registerStats,
      pinjaman: {
        total_dicairkan: Number(loanStats[0].total_dicairkan || 0),
        total_pinjaman_aktif: Number(loanStats[0].total_pinjaman_aktif || 0),
        total_sisa_pinjaman: Number(loanStats[0].total_sisa_pinjaman || 0),
        jumlah_cair: Number(loanStats[0].jumlah_cair || 0),
        jumlah_menunggu: Number(loanStats[0].jumlah_menunggu || 0),
      },
      pengajuan_menunggu: pengajuanMenunggu,
      ringkasan_angsuran: {
        total_terbayar: Number(ringkasanAngsuran[0].total_terbayar || 0),
        melalui_potong_gaji: Number(ringkasanAngsuran[0].melalui_potong_gaji || 0),
        melalui_langsung: Number(ringkasanAngsuran[0].melalui_langsung || 0),
        jumlah_transaksi: Number(ringkasanAngsuran[0].jumlah_transaksi || 0),
      },
      ringkasan_potongan: ringkasanPotongan,
      laporan_terbaru: laporanTerbaru,
    });
  } catch (err) {
    console.error('Dashboard manajer error:', err);
    res.status(500).json({ message: 'Gagal memuat dashboard manajer.' });
  }
}

module.exports = { dashboardPengurus, dashboardManajer };
