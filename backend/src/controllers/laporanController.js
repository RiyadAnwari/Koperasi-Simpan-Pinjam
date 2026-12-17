const { pool, withTransaction } = require('../config/db');
const { getSaldoKas } = require('../services/kasService');
const { getParameterMap, getSaldoSimpananAnggota } = require('../services/simpananService');
const { generateDocNumber } = require('../utils/docNumbers');

const REPORT_TITLES = {
  pendaftaran: { title: 'Laporan Pendaftaran Anggota Baru', prefix: 'LAP-PA', outputNo: 2 },
  simpanan_pokok: { title: 'Laporan Setoran dan Saldo Simpanan Pokok', prefix: 'LAP-SP', outputNo: 4 },
  simpanan_wajib: { title: 'Laporan Simpanan Wajib Anggota', prefix: 'LAP-SW', outputNo: 15 },
  simpanan_sukarela: { title: 'Laporan Setoran dan Saldo Simpanan Sukarela', prefix: 'LAP-SS', outputNo: 6 },
  pinjaman: { title: 'Laporan Pengajuan dan Analisis Pinjaman', prefix: 'LAP-PJ', outputNo: 10 },
  keputusan_pencairan: { title: 'Laporan Keputusan dan Pencairan Pinjaman', prefix: 'LAP-KP', outputNo: 10 },
  angsuran: { title: 'Laporan Pembayaran Angsuran Pinjaman', prefix: 'LAP-ANG', outputNo: 13 },
  potongan_gaji: { title: 'Laporan Potongan Gaji Anggota', prefix: 'LAP-PG', outputNo: 11 },
  penarikan: { title: 'Laporan Penarikan Simpanan Anggota', prefix: 'LAP-TR', outputNo: 22 },
  perubahan_data: { title: 'Laporan Perubahan Data Anggota', prefix: 'LAP-PDA', outputNo: 20 },
  saldo_anggota: { title: 'Laporan Saldo Simpanan Setiap Anggota', prefix: 'LAP-SA', outputNo: 17 },
  saldo_koperasi: { title: 'Laporan Saldo Koperasi', prefix: 'LAP-SK', outputNo: 18 },
  riwayat_transaksi_anggota: { title: 'Laporan Riwayat Transaksi Anggota', prefix: 'LAP-RTA', outputNo: 23 },
};

async function generateReport(req, res) {
  try {
    const { kategori = 'saldo_koperasi', periode = '', start_date = '', end_date = '', no_anggota = '' } = req.query;
    const meta = REPORT_TITLES[kategori];
    if (!meta) {
      return res.status(400).json({ message: 'Kategori laporan tidak dikenali.' });
    }

    const paramsMap = await getParameterMap(pool);
    const pStart = start_date || (periode ? `${periode}-01` : '');
    const pEnd = end_date || (periode ? `${periode}-31` : '');

    let rows = [];
    let summary = {};
    let memberInfo = null;

    if (kategori === 'pendaftaran') {
      const w = [];
      const p = [];
      if (pStart) { w.push('tgl_daftar >= ?'); p.push(pStart); }
      if (pEnd) { w.push('tgl_daftar <= ?'); p.push(pEnd); }
      const ws = w.length ? `WHERE ${w.join(' AND ')}` : '';
      const [data] = await pool.query(
        `SELECT no_anggota, nama, bagian, tgl_daftar, status, pokok_lunas, is_demo FROM anggota ${ws} ORDER BY tgl_daftar DESC`,
        p
      );
      rows = data;
      summary = {
        total_anggota: data.length,
        aktif: data.filter((r) => r.status === 'AKTIF').length,
        terdaftar: data.filter((r) => r.status === 'TERDAFTAR').length,
      };
    } else if (['simpanan_pokok', 'simpanan_wajib', 'simpanan_sukarela'].includes(kategori)) {
      const jenis = kategori === 'simpanan_pokok' ? 'POKOK' : kategori === 'simpanan_wajib' ? 'WAJIB' : 'SUKARELA';
      const w = ['ts.jenis = ?'];
      const p = [jenis];
      if (pStart) { w.push('ts.tanggal >= ?'); p.push(pStart); }
      if (pEnd) { w.push('ts.tanggal <= ?'); p.push(pEnd); }
      if (no_anggota) { w.push('ts.no_anggota = ?'); p.push(no_anggota); }
      const [data] = await pool.query(
        `SELECT ts.no_bukti, ts.tanggal, ts.no_anggota, a.nama, a.bagian, ts.sumber, ts.cara_setor, ts.jumlah, ts.saldo_sesudah, ts.is_demo
         FROM transaksi_simpanan ts
         INNER JOIN anggota a ON ts.no_anggota = a.no_anggota
         WHERE ${w.join(' AND ')}
         ORDER BY ts.tanggal DESC, ts.id_simpanan DESC`,
        p
      );
      rows = data;
      summary = {
        jumlah_transaksi: data.length,
        total_setoran: data.reduce((s, r) => s + Number(r.jumlah), 0),
      };
    } else if (kategori === 'pinjaman' || kategori === 'keputusan_pencairan') {
      const w = [];
      const p = [];
      if (kategori === 'keputusan_pencairan') w.push("p.status IN ('DISETUJUI', 'DITOLAK', 'CAIR', 'LUNAS')");
      if (pStart) { w.push('p.tgl_ajuan >= ?'); p.push(pStart); }
      if (pEnd) { w.push('p.tgl_ajuan <= ?'); p.push(pEnd); }
      if (no_anggota) { w.push('p.no_anggota = ?'); p.push(no_anggota); }
      const ws = w.length ? `WHERE ${w.join(' AND ')}` : '';
      const [data] = await pool.query(
        `SELECT p.id_pinjaman, p.no_anggota, a.nama, a.bagian, p.tgl_ajuan, p.jumlah_ajuan, p.jangka_bulan,
                p.rekomendasi, p.no_rekomendasi, p.keputusan, p.no_sk, p.jumlah_disetujui, p.tgl_cair,
                p.no_bukti_cair, p.sisa_pinjaman, p.status, p.is_demo
         FROM pinjaman p
         INNER JOIN anggota a ON p.no_anggota = a.no_anggota
         ${ws}
         ORDER BY p.tgl_ajuan DESC, p.id_pinjaman DESC`,
        p
      );
      rows = data;
      summary = {
        total_pengajuan: data.length,
        total_nominal_ajuan: data.reduce((s, r) => s + Number(r.jumlah_ajuan), 0),
        total_disetujui: data.reduce((s, r) => s + Number(r.jumlah_disetujui || 0), 0),
        total_sisa_pinjaman: data.reduce((s, r) => s + Number(r.sisa_pinjaman || 0), 0),
      };
    } else if (kategori === 'angsuran') {
      const w = [];
      const p = [];
      if (pStart) { w.push('b.tgl_bayar >= ?'); p.push(pStart); }
      if (pEnd) { w.push('b.tgl_bayar <= ?'); p.push(pEnd); }
      if (no_anggota) { w.push('pj.no_anggota = ?'); p.push(no_anggota); }
      const ws = w.length ? `WHERE ${w.join(' AND ')}` : '';
      const [data] = await pool.query(
        `SELECT b.no_kuitansi, b.tgl_bayar, pj.no_anggota, a.nama, pj.no_perjanjian,
                j.angsuran_ke, j.pokok, j.jasa, b.jumlah, b.sisa_sesudah, b.sumber, b.is_demo
         FROM pembayaran_angsuran b
         INNER JOIN jadwal_angsuran j ON b.id_jadwal = j.id_jadwal
         INNER JOIN pinjaman pj ON j.id_pinjaman = pj.id_pinjaman
         INNER JOIN anggota a ON pj.no_anggota = a.no_anggota
         ${ws}
         ORDER BY b.tgl_bayar DESC, b.id_bayar DESC`,
        p
      );
      rows = data;
      summary = {
        jumlah_pembayaran: data.length,
        total_angsuran: data.reduce((s, r) => s + Number(r.jumlah), 0),
      };
    } else if (kategori === 'potongan_gaji') {
      const w = [];
      const p = [];
      if (periode) { w.push('pg.periode = ?'); p.push(periode); }
      if (no_anggota) { w.push('pg.no_anggota = ?'); p.push(no_anggota); }
      const ws = w.length ? `WHERE ${w.join(' AND ')}` : '';
      const [data] = await pool.query(
        `SELECT pg.periode, pg.no_anggota, a.nama, a.bagian, pg.wajib, pg.angsuran, pg.total,
                pg.tgl_kirim, pg.tgl_hasil, pg.tgl_potong, pg.status, pg.is_demo
         FROM potongan_gaji pg
         INNER JOIN anggota a ON pg.no_anggota = a.no_anggota
         ${ws}
         ORDER BY pg.periode DESC, a.nama ASC`,
        p
      );
      rows = data;
      summary = {
        jumlah_baris: data.length,
        total_wajib: data.reduce((s, r) => s + Number(r.wajib), 0),
        total_angsuran: data.reduce((s, r) => s + Number(r.angsuran), 0),
        total_potongan: data.reduce((s, r) => s + Number(r.total), 0),
      };
    } else if (kategori === 'penarikan') {
      const w = [];
      const p = [];
      if (pStart) { w.push('pr.tanggal >= ?'); p.push(pStart); }
      if (pEnd) { w.push('pr.tanggal <= ?'); p.push(pEnd); }
      if (no_anggota) { w.push('pr.no_anggota = ?'); p.push(no_anggota); }
      const ws = w.length ? `WHERE ${w.join(' AND ')}` : '';
      const [data] = await pool.query(
        `SELECT pr.no_bukti, pr.tanggal, pr.no_anggota, a.nama, a.bagian, pr.jenis,
                pr.saldo_sebelum, pr.jumlah, pr.saldo_sesudah, pr.is_demo
         FROM penarikan pr
         INNER JOIN anggota a ON pr.no_anggota = a.no_anggota
         ${ws}
         ORDER BY pr.tanggal DESC, pr.id_tarik DESC`,
        p
      );
      rows = data;
      summary = {
        jumlah_penarikan: data.length,
        total_penarikan: data.reduce((s, r) => s + Number(r.jumlah), 0),
      };
    } else if (kategori === 'perubahan_data') {
      const w = [];
      const p = [];
      if (pStart) { w.push('r.tanggal >= ?'); p.push(pStart); }
      if (pEnd) { w.push('r.tanggal <= ?'); p.push(pEnd); }
      if (no_anggota) { w.push('r.no_anggota = ?'); p.push(no_anggota); }
      const ws = w.length ? `WHERE ${w.join(' AND ')}` : '';
      const [data] = await pool.query(
        `SELECT r.no_bukti, r.tanggal, r.no_anggota, a.nama, r.nama_field, r.nilai_lama, r.nilai_baru, r.alasan, r.dokumen_pendukung, r.is_demo
         FROM riwayat_perubahan r
         INNER JOIN anggota a ON r.no_anggota = a.no_anggota
         ${ws}
         ORDER BY r.tanggal DESC, r.id_ubah DESC`,
        p
      );
      rows = data;
      summary = { jumlah_perubahan: data.length };
    } else if (kategori === 'saldo_anggota' || kategori === 'saldo_koperasi') {
      const endFilter = pEnd || null;
      const dateWhere = endFilter ? 'AND tanggal <= ?' : '';
      const dateParams = endFilter ? [endFilter] : [];
      const [members] = await pool.query('SELECT no_anggota, nama, bagian, status, is_demo FROM anggota ORDER BY nama ASC');
      const resultRows = [];
      let totalPokok = 0;
      let totalWajib = 0;
      let totalSukarela = 0;

      for (const m of members) {
        if (no_anggota && m.no_anggota !== no_anggota) continue;
        const s = await getSaldoSimpananAnggota(pool, m.no_anggota, endFilter);
        const [loanRows] = await pool.query(
          "SELECT COALESCE(SUM(sisa_pinjaman), 0) AS sisa FROM pinjaman WHERE no_anggota = ? AND status = 'CAIR'",
          [m.no_anggota]
        );
        const sisaPinjaman = Number(loanRows[0].sisa || 0);
        totalPokok += s.POKOK;
        totalWajib += s.WAJIB;
        totalSukarela += s.SUKARELA;
        resultRows.push({
          no_anggota: m.no_anggota,
          nama: m.nama,
          bagian: m.bagian,
          status: m.status,
          saldo_pokok: s.POKOK,
          saldo_wajib: s.WAJIB,
          saldo_sukarela: s.SUKARELA,
          total_simpanan: s.TOTAL,
          sisa_pinjaman: sisaPinjaman,
          is_demo: m.is_demo,
        });
      }
      void dateWhere;
      void dateParams;
      rows = resultRows;
      const saldoKas = await getSaldoKas(pool);
      summary = {
        jumlah_anggota: resultRows.length,
        total_pokok: totalPokok,
        total_wajib: totalWajib,
        total_sukarela: totalSukarela,
        total_simpanan_koperasi: totalPokok + totalWajib + totalSukarela,
        total_sisa_pinjaman: resultRows.reduce((s, r) => s + r.sisa_pinjaman, 0),
        saldo_kas_koperasi: saldoKas,
      };
    } else if (kategori === 'riwayat_transaksi_anggota') {
      if (!no_anggota) {
        return res.status(400).json({ message: 'Pilih anggota terlebih dahulu untuk Laporan Riwayat Transaksi Anggota.' });
      }
      const [mRows] = await pool.query('SELECT no_anggota, nama, bagian, status, tgl_daftar FROM anggota WHERE no_anggota = ?', [no_anggota]);
      if (mRows.length === 0) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
      memberInfo = mRows[0];

      // Saldo awal sebelum pStart (jika ada pStart)
      let saldoAwal = { POKOK: 0, WAJIB: 0, SUKARELA: 0, TOTAL: 0 };
      if (pStart) {
        const dtPrev = new Date(`${pStart}T00:00:00Z`);
        dtPrev.setUTCDate(dtPrev.getUTCDate() - 1);
        saldoAwal = await getSaldoSimpananAnggota(pool, no_anggota, dtPrev.toISOString().slice(0, 10));
      }

      const txWSimp = ['no_anggota = ?'];
      const txPSimp = [no_anggota];
      const txWTarik = ['no_anggota = ?'];
      const txPTarik = [no_anggota];
      const txWBayar = ['pj.no_anggota = ?'];
      const txPBayar = [no_anggota];
      if (pStart) {
        txWSimp.push('tanggal >= ?'); txPSimp.push(pStart);
        txWTarik.push('tanggal >= ?'); txPTarik.push(pStart);
        txWBayar.push('b.tgl_bayar >= ?'); txPBayar.push(pStart);
      }
      if (pEnd) {
        txWSimp.push('tanggal <= ?'); txPSimp.push(pEnd);
        txWTarik.push('tanggal <= ?'); txPTarik.push(pEnd);
        txWBayar.push('b.tgl_bayar <= ?'); txPBayar.push(pEnd);
      }

      const [simp] = await pool.query(
        `SELECT tanggal, no_bukti, CONCAT('Setoran simpanan ', LOWER(jenis), ' (', sumber, ')') AS uraian, jumlah, saldo_sesudah AS saldo_sisa, 'MASUK' AS arah
         FROM transaksi_simpanan WHERE ${txWSimp.join(' AND ')}`,
        txPSimp
      );
      const [tarik] = await pool.query(
        `SELECT tanggal, no_bukti, CONCAT('Penarikan simpanan ', LOWER(jenis)) AS uraian, jumlah, saldo_sesudah AS saldo_sisa, 'KELUAR' AS arah
         FROM penarikan WHERE ${txWTarik.join(' AND ')}`,
        txPTarik
      );
      const [bayar] = await pool.query(
        `SELECT b.tgl_bayar AS tanggal, b.no_kuitansi AS no_bukti, CONCAT('Angsuran pinjaman ke-', j.angsuran_ke, ' (', b.sumber, ')') AS uraian, b.jumlah, b.sisa_sesudah AS saldo_sisa, 'ANGSURAN' AS arah
         FROM pembayaran_angsuran b
         INNER JOIN jadwal_angsuran j ON b.id_jadwal = j.id_jadwal
         INNER JOIN pinjaman pj ON j.id_pinjaman = pj.id_pinjaman
         WHERE ${txWBayar.join(' AND ')}`,
        txPBayar
      );

      rows = [...simp, ...tarik, ...bayar].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      const saldoAkhir = await getSaldoSimpananAnggota(pool, no_anggota, pEnd || null);
      const [loanSisa] = await pool.query(
        "SELECT COALESCE(SUM(sisa_pinjaman), 0) AS sisa FROM pinjaman WHERE no_anggota = ? AND status = 'CAIR'",
        [no_anggota]
      );

      summary = {
        saldo_awal: saldoAwal,
        saldo_akhir: saldoAkhir,
        sisa_pinjaman_akhir: Number(loanSisa[0].sisa || 0),
        jumlah_mutasi: rows.length,
      };
    }

    res.json({
      kategori,
      judul: meta.title,
      output_no: meta.outputNo,
      periode: periode || (pStart || pEnd ? `${pStart || '...'} s/d ${pEnd || '...'}` : 'Semua Periode'),
      koperasi: {
        nama: paramsMap.NAMA_KOPERASI || 'Koperasi Simpan Pinjam Karyawan PT ABC',
        alamat: paramsMap.ALAMAT_KOPERASI || 'Jl. Contoh No. 123, Padang, Sumatera Barat',
        telp: paramsMap.TELP_KOPERASI || '(0751) 000000',
      },
      anggota: memberInfo,
      summary,
      rows,
    });
  } catch (err) {
    console.error('Generate report error:', err);
    res.status(500).json({ message: 'Gagal menyusun laporan.' });
  }
}

async function listArsipDokumen(req, res) {
  try {
    const { tujuan = '', status_persetujuan = '', arsip = '', q = '', page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (tujuan) { where.push('d.tujuan = ?'); params.push(tujuan); }
    if (status_persetujuan) { where.push('d.status_persetujuan = ?'); params.push(status_persetujuan); }
    if (arsip) { where.push('d.arsip = ?'); params.push(arsip); }
    if (q) {
      where.push('(d.jenis_dokumen LIKE ? OR d.no_dokumen LIKE ? OR a.nama LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const ws = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM dokumen_keluaran d LEFT JOIN anggota a ON d.no_anggota = a.no_anggota ${ws}`,
      params
    );
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT d.*, a.nama AS nama_anggota, u.nama AS nama_penyetuju
       FROM dokumen_keluaran d
       LEFT JOIN anggota a ON d.no_anggota = a.no_anggota
       LEFT JOIN pengguna u ON d.disetujui_oleh = u.id_user
       ${ws}
       ORDER BY d.tanggal DESC, d.id_dokumen DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      data: rows,
      pagination: { page: pageNum, limit: limitNum, total, total_pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    console.error('List arsip error:', err);
    res.status(500).json({ message: 'Gagal memuat arsip dokumen keluaran.' });
  }
}

async function simpanArsipLaporan(req, res) {
  try {
    const { kategori, periode = '', arsip = 'C', data_snapshot = null, no_anggota = null } = req.body;
    const meta = REPORT_TITLES[kategori];
    if (!meta) return res.status(400).json({ message: 'Kategori laporan tidak valid.' });
    if (!['A', 'N', 'C'].includes(arsip)) return res.status(400).json({ message: 'Kode arsip harus A, N, atau C.' });

    const tgl = new Date().toISOString().slice(0, 10);
    const result = await withTransaction(async (conn) => {
      const noDokumen = await generateDocNumber(conn, meta.prefix, tgl, 'dokumen_keluaran', 'no_dokumen');
      const [resIns] = await conn.query(
        `INSERT INTO dokumen_keluaran
           (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, periode, status_persetujuan, data_snapshot, is_demo)
         VALUES (?, ?, ?, ?, 'MANAJER', ?, ?, 'MENUNGGU', ?, FALSE)`,
        [no_anggota || null, meta.title, noDokumen, tgl, arsip, periode ? periode.slice(0, 7) : tgl.slice(0, 7), data_snapshot ? JSON.stringify(data_snapshot) : null]
      );
      return { id_dokumen: resIns.insertId, no_dokumen: noDokumen, jenis_dokumen: meta.title };
    });

    res.status(201).json({
      message: `Laporan ${result.no_dokumen} berhasil diarsipkan dan dikirim untuk pemeriksaan Manajer.`,
      data: result,
    });
  } catch (err) {
    console.error('Simpan arsip error:', err);
    res.status(500).json({ message: 'Gagal mengarsipkan laporan.' });
  }
}

async function putuskanLaporan(req, res) {
  try {
    const { id } = req.params;
    const { status_persetujuan, catatan_manajer = '' } = req.body;
    if (!['DISETUJUI', 'DITOLAK'].includes(status_persetujuan)) {
      return res.status(400).json({ message: 'Status persetujuan laporan harus DISETUJUI atau DITOLAK.' });
    }

    const tgl = new Date().toISOString().slice(0, 10);
    const [rows] = await pool.query('SELECT * FROM dokumen_keluaran WHERE id_dokumen = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Dokumen laporan tidak ditemukan.' });

    await pool.query(
      `UPDATE dokumen_keluaran
       SET status_persetujuan = ?, disetujui_oleh = ?, tgl_persetujuan = ?, catatan_manajer = ?
       WHERE id_dokumen = ?`,
      [status_persetujuan, req.user.id_user, tgl, catatan_manajer || null, id]
    );

    res.json({ message: `Laporan ${rows[0].no_dokumen} berhasil diberi status ${status_persetujuan}.` });
  } catch (err) {
    console.error('Putuskan laporan error:', err);
    res.status(500).json({ message: 'Gagal memproses persetujuan laporan.' });
  }
}

async function listMutasiKas(req, res) {
  try {
    const { arah = '', jenis_sumber = '', page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (arah) { where.push('k.arah = ?'); params.push(arah); }
    if (jenis_sumber) { where.push('k.jenis_sumber = ?'); params.push(jenis_sumber); }
    const ws = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM mutasi_kas k ${ws}`, params);
    const [rows] = await pool.query(
      `SELECT k.*, u.nama AS pencatat
       FROM mutasi_kas k
       LEFT JOIN pengguna u ON k.dicatat_oleh = u.id_user
       ${ws}
       ORDER BY k.id_kas DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );
    const saldoKas = await getSaldoKas(pool);

    res.json({
      saldo_kas: saldoKas,
      data: rows,
      pagination: { page: pageNum, limit: limitNum, total: Number(countRows[0].total), total_pages: Math.ceil(Number(countRows[0].total) / limitNum) || 1 },
    });
  } catch (err) {
    console.error('Mutasi kas error:', err);
    res.status(500).json({ message: 'Gagal memuat mutasi kas koperasi.' });
  }
}

module.exports = {
  generateReport,
  listArsipDokumen,
  simpanArsipLaporan,
  putuskanLaporan,
  listMutasiKas,
};
