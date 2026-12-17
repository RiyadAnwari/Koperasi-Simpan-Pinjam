const { pool, withTransaction } = require('../config/db');
const { catatSetoranSimpanan, getParameterMap } = require('../services/simpananService');
const { catatMutasiKas } = require('../services/kasService');
const { generateDocNumber } = require('../utils/docNumbers');

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

async function listPotonganGaji(req, res) {
  try {
    const { periode = '', status = '', q = '' } = req.query;
    const [periodeRows] = await pool.query('SELECT DISTINCT periode FROM potongan_gaji ORDER BY periode DESC');
    const selectedPeriode = periode || periodeRows[0]?.periode || new Date().toISOString().slice(0, 7);

    const where = ['pg.periode = ?'];
    const params = [selectedPeriode];
    if (status) { where.push('pg.status = ?'); params.push(status); }
    if (q) {
      where.push('(a.nama LIKE ? OR a.no_anggota LIKE ? OR a.bagian LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const [rows] = await pool.query(
      `SELECT pg.*, a.nama, a.bagian, u.nama AS pencatat
       FROM potongan_gaji pg
       INNER JOIN anggota a ON pg.no_anggota = a.no_anggota
       LEFT JOIN pengguna u ON pg.dicatat_oleh = u.id_user
       WHERE ${where.join(' AND ')}
       ORDER BY a.nama ASC`,
      params
    );

    const summary = rows.reduce(
      (acc, r) => {
        acc.total_wajib += Number(r.wajib);
        acc.total_angsuran += Number(r.angsuran);
        acc.total_potongan += Number(r.total);
        acc.jumlah_anggota += 1;
        if (r.status === 'SELESAI') acc.selesai += 1;
        else if (r.status === 'DIPROSES') acc.diproses += 1;
        else acc.dikirim += 1;
        return acc;
      },
      { total_wajib: 0, total_angsuran: 0, total_potongan: 0, jumlah_anggota: 0, dikirim: 0, diproses: 0, selesai: 0 }
    );

    res.json({
      periode: selectedPeriode,
      periode_list: periodeRows.map((r) => r.periode),
      summary,
      data: rows,
    });
  } catch (err) {
    console.error('List potongan gaji error:', err);
    res.status(500).json({ message: 'Gagal memuat data potongan gaji.' });
  }
}

/**
 * Penghubung P: Susun dan kirim daftar potongan simpanan wajib & angsuran untuk periode tertentu.
 */
async function generatePotonganPeriode(req, res) {
  try {
    const { periode, tgl_kirim } = req.body;
    if (!periode || !/^\d{4}-\d{2}$/.test(periode)) {
      return res.status(400).json({ message: 'Format periode harus YYYY-MM (misal 2026-12).' });
    }
    const tanggalKirim = tgl_kirim || new Date().toISOString().slice(0, 10);

    const result = await withTransaction(async (conn) => {
      const params = await getParameterMap(conn);
      const wajibNominal = Number(params.SIMPANAN_WAJIB || 50000);

      const [activeMembers] = await conn.query(
        "SELECT no_anggota, nama, is_demo FROM anggota WHERE status = 'AKTIF' ORDER BY no_anggota ASC"
      );
      if (activeMembers.length === 0) {
        const err = new Error('Tidak ada anggota berstatus AKTIF untuk dibuatkan daftar potongan gaji.');
        err.status = 400;
        throw err;
      }

      let createdCount = 0;
      let skippedCount = 0;

      for (const m of activeMembers) {
        const [exists] = await conn.query(
          'SELECT id_potongan FROM potongan_gaji WHERE no_anggota = ? AND periode = ?',
          [m.no_anggota, periode]
        );
        if (exists.length > 0) {
          skippedCount += 1;
          continue;
        }

        let angsuranNominal = 0;
        // Ambil 1 angsuran tertua per pinjaman aktif yang belum dibayar hingga periode ini
        const seenLoans = new Set();
        const [dueWithLoan] = await conn.query(
          `SELECT j.id_jadwal, j.id_pinjaman, (j.pokok + j.jasa) AS total_angsuran,
                  COALESCE((SELECT SUM(b.jumlah) FROM pembayaran_angsuran b WHERE b.id_jadwal = j.id_jadwal), 0) AS sudah
           FROM jadwal_angsuran j
           INNER JOIN pinjaman p ON j.id_pinjaman = p.id_pinjaman
           WHERE p.no_anggota = ?
             AND p.status = 'CAIR'
             AND p.cara_bayar = 'POTONG_GAJI'
             AND j.status = 'BELUM'
             AND DATE_FORMAT(j.jatuh_tempo, '%Y-%m') <= ?
           ORDER BY j.id_pinjaman ASC, j.angsuran_ke ASC`,
          [m.no_anggota, periode]
        );

        for (const d of dueWithLoan) {
          if (seenLoans.has(d.id_pinjaman)) continue;
          seenLoans.add(d.id_pinjaman);
          angsuranNominal += Math.max(0, round2(Number(d.total_angsuran) - Number(d.sudah)));
        }

        const total = round2(wajibNominal + angsuranNominal);

        await conn.query(
          `INSERT INTO potongan_gaji (no_anggota, periode, wajib, angsuran, total, tgl_kirim, status, dicatat_oleh, is_demo)
           VALUES (?, ?, ?, ?, ?, ?, 'DIKIRIM', ?, ?)`,
          [m.no_anggota, periode, wajibNominal, angsuranNominal, total, tanggalKirim, req.user.id_user, Boolean(m.is_demo)]
        );
        createdCount += 1;
      }

      if (createdCount > 0) {
        const noLapWajib = await generateDocNumber(conn, 'LPW', tanggalKirim, 'dokumen_keluaran', 'no_dokumen');
        const noLapCicilan = await generateDocNumber(conn, 'LPC', tanggalKirim, 'dokumen_keluaran', 'no_dokumen');
        await conn.query(
          `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, periode, status_persetujuan, is_demo)
           VALUES
             (NULL, 'Laporan Simpanan Wajib', ?, ?, 'MANAJER', 'C', ?, 'MENUNGGU', FALSE),
             (NULL, 'Laporan Cicilan Pinjaman Karyawan', ?, ?, 'MANAJER', 'C', ?, 'MENUNGGU', FALSE)`,
          [noLapWajib, tanggalKirim, periode, noLapCicilan, tanggalKirim, periode]
        );
      }

      return { periode, createdCount, skippedCount };
    });

    res.status(201).json({
      message:
        result.createdCount > 0
          ? `Laporan potongan periode ${result.periode} berhasil disusun & dikirim ke Penggajian (${result.createdCount} anggota).`
          : `Seluruh anggota aktif periode ${result.periode} sudah tercatat di daftar potongan gaji.`,
      data: result,
    });
  } catch (err) {
    console.error('Generate potongan error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal menyusun daftar potongan gaji.' });
  }
}

async function exportCsvPotongan(req, res) {
  try {
    const { periode } = req.query;
    if (!periode) return res.status(400).json({ message: 'Parameter periode wajib diisi.' });

    const [rows] = await pool.query(
      `SELECT pg.periode, pg.no_anggota, a.nama, a.bagian, pg.wajib, pg.angsuran, pg.total, pg.status, pg.tgl_kirim
       FROM potongan_gaji pg
       INNER JOIN anggota a ON pg.no_anggota = a.no_anggota
       WHERE pg.periode = ?
       ORDER BY a.nama ASC`,
      [periode]
    );

    const header = 'periode,no_anggota,nama,bagian,wajib,angsuran,total,status,tgl_kirim';
    const lines = rows.map(
      (r) =>
        `${r.periode},${r.no_anggota},"${String(r.nama).replace(/"/g, '""')}","${String(r.bagian).replace(/"/g, '""')}",${r.wajib},${r.angsuran},${r.total},${r.status},${r.tgl_kirim || ''}`
    );
    const csv = [header, ...lines].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="potongan_gaji_${periode}.csv"`);
    res.send(csv);
  } catch (err) {
    console.error('Export CSV error:', err);
    res.status(500).json({ message: 'Gagal mengekspor CSV potongan gaji.' });
  }
}

/**
 * Penghubung Q: Mencatat hasil potongan gaji dari Subsistem Penggajian (manual batch atau impor CSV)
 */
async function terimaHasilPotongan(req, res) {
  try {
    const {
      periode,
      tgl_hasil,
      tgl_potong,
      items = null, // opsional array { no_anggota, wajib, angsuran, catatan } dari CSV atau checklist
      hasil_periksa = 'SESUAI',
      lampiran = 'Laporan Hasil Potongan Gaji dari Subsistem Penggajian',
    } = req.body;

    if (!periode) return res.status(400).json({ message: 'Periode wajib diisi.' });
    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({ message: 'Hasil potongan belum memenuhi pemeriksaan LENGKAP atau SESUAI.' });
    }

    const tglHasilVal = tgl_hasil || new Date().toISOString().slice(0, 10);
    const tglPotongVal = tgl_potong || tglHasilVal;

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT pg.*, a.nama FROM potongan_gaji pg
         INNER JOIN anggota a ON pg.no_anggota = a.no_anggota
         WHERE pg.periode = ? AND pg.status <> 'SELESAI'
         FOR UPDATE`,
        [periode]
      );

      if (rows.length === 0) {
        const err = new Error(`Tidak ada potongan berstatus DIKIRIM/DIPROSES pada periode ${periode} (atau seluruhnya sudah SELESAI).`);
        err.status = 400;
        throw err;
      }

      const itemMap = Array.isArray(items)
        ? Object.fromEntries(items.map((it) => [String(it.no_anggota).trim(), it]))
        : null;

      let processed = 0;
      let totalWajibMasuk = 0;
      let totalAngsuranMasuk = 0;

      for (const pg of rows) {
        if (itemMap && !itemMap[pg.no_anggota]) continue;
        const override = itemMap ? itemMap[pg.no_anggota] : null;
        const wajibAmt = override && override.wajib !== undefined ? Number(override.wajib) : Number(pg.wajib);
        const angsuranAmt = override && override.angsuran !== undefined ? Number(override.angsuran) : Number(pg.angsuran);

        await conn.query(
          `UPDATE potongan_gaji
           SET wajib = ?, angsuran = ?, total = ?, tgl_hasil = ?, tgl_potong = ?, status = 'SELESAI', dicatat_oleh = ?, catatan = ?
           WHERE id_potongan = ?`,
          [wajibAmt, angsuranAmt, round2(wajibAmt + angsuranAmt), tglHasilVal, tglPotongVal, req.user.id_user, override?.catatan || null, pg.id_potongan]
        );

        // 1. Catat transaksi simpanan wajib jika > 0
        if (wajibAmt > 0) {
          await catatSetoranSimpanan(
            conn,
            {
              no_anggota: pg.no_anggota,
              jenis: 'WAJIB',
              sumber: 'POTONG_GAJI',
              tanggal: tglPotongVal,
              jumlah: wajibAmt,
              id_potongan: pg.id_potongan,
            },
            req.user.id_user
          );
          totalWajibMasuk += wajibAmt;
        }

        // 2. Catat pembayaran angsuran jika > 0
        if (angsuranAmt > 0) {
          let remainingPay = angsuranAmt;
          const [dueJadwal] = await conn.query(
            `SELECT j.*, p.sisa_pinjaman, p.is_demo
             FROM jadwal_angsuran j
             INNER JOIN pinjaman p ON j.id_pinjaman = p.id_pinjaman
             WHERE p.no_anggota = ? AND p.status = 'CAIR' AND p.cara_bayar = 'POTONG_GAJI' AND j.status = 'BELUM'
             ORDER BY j.jatuh_tempo ASC, j.angsuran_ke ASC
             FOR UPDATE`,
            [pg.no_anggota]
          );

          for (const j of dueJadwal) {
            if (remainingPay <= 0) break;
            const [paidRows] = await conn.query(
              'SELECT COALESCE(SUM(jumlah), 0) AS paid FROM pembayaran_angsuran WHERE id_jadwal = ?',
              [j.id_jadwal]
            );
            const totalBaris = round2(Number(j.pokok) + Number(j.jasa));
            const sudah = Number(paidRows[0].paid || 0);
            const tagihan = round2(totalBaris - sudah);
            if (tagihan <= 0) continue;

            const bayarIni = Math.min(remainingPay, tagihan);
            const [loanRow] = await conn.query('SELECT sisa_pinjaman FROM pinjaman WHERE id_pinjaman = ?', [j.id_pinjaman]);
            const sisaSesudah = Math.max(0, round2(Number(loanRow[0].sisa_pinjaman) - bayarIni));

            const noBpc = await generateDocNumber(conn, 'BPC', tglPotongVal, 'pembayaran_angsuran', 'no_kuitansi');
            const [resBayar] = await conn.query(
              `INSERT INTO pembayaran_angsuran (id_jadwal, id_potongan, tgl_bayar, jumlah, sisa_sesudah, sumber, no_kuitansi, dicatat_oleh, is_demo)
               VALUES (?, ?, ?, ?, ?, 'POTONG_GAJI', ?, ?, ?)`,
              [j.id_jadwal, pg.id_potongan, tglPotongVal, bayarIni, sisaSesudah, noBpc, req.user.id_user, Boolean(pg.is_demo)]
            );

            const statusJ = round2(sudah + bayarIni) >= totalBaris ? 'LUNAS' : 'BELUM';
            await conn.query('UPDATE jadwal_angsuran SET status = ? WHERE id_jadwal = ?', [statusJ, j.id_jadwal]);

            const [belum] = await conn.query(
              "SELECT COUNT(*) AS c FROM jadwal_angsuran WHERE id_pinjaman = ? AND status = 'BELUM'",
              [j.id_pinjaman]
            );
            const statusP = Number(belum[0].c) === 0 || sisaSesudah <= 0 ? 'LUNAS' : 'CAIR';
            await conn.query('UPDATE pinjaman SET sisa_pinjaman = ?, status = ? WHERE id_pinjaman = ?', [
              sisaSesudah,
              statusP,
              j.id_pinjaman,
            ]);

            await conn.query(
              `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
               VALUES (?, 'Bukti Potongan Cicilan', ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?)`,
              [pg.no_anggota, noBpc, tglPotongVal, resBayar.insertId, periode, Boolean(pg.is_demo)]
            );

            await catatMutasiKas(conn, {
              tanggal: tglPotongVal,
              arah: 'MASUK',
              jumlah: bayarIni,
              jenis_sumber: 'ANGSURAN',
              id_sumber: resBayar.insertId,
              dicatat_oleh: req.user.id_user,
              keterangan: `Potong Gaji Angsuran ke-${j.angsuran_ke} - ${pg.nama}`,
              is_demo: Boolean(pg.is_demo),
            });

            remainingPay = round2(remainingPay - bayarIni);
            totalAngsuranMasuk += bayarIni;
          }
        }

        processed += 1;
      }

      if (processed > 0) {
        const noDokQ = await generateDocNumber(conn, 'HPQ', tglHasilVal, 'dokumen_masuk', 'no_dokumen');
        await conn.query(
          `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, hasil_periksa, diperiksa_oleh, is_demo)
           VALUES (NULL, 'Laporan Hasil Potongan Gaji', ?, ?, ?, ?, ?, FALSE)`,
          [noDokQ, tglHasilVal, `${lampiran} (Periode ${periode})`, hasil_periksa, req.user.id_user]
        );
      }

      return { periode, processed, totalWajibMasuk, totalAngsuranMasuk };
    });

    res.json({
      message: `Hasil potongan gaji periode ${result.periode} berhasil dicatat (${result.processed} anggota, saldo & kas terbarui).`,
      data: result,
    });
  } catch (err) {
    console.error('Terima hasil potongan error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mencatat hasil potongan gaji.' });
  }
}

module.exports = {
  listPotonganGaji,
  generatePotonganPeriode,
  exportCsvPotongan,
  terimaHasilPotongan,
};
