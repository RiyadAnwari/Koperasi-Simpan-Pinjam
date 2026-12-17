const { pool, withTransaction } = require('../config/db');
const { getSaldoSimpananAnggota } = require('../services/simpananService');
const { catatMutasiKas } = require('../services/kasService');
const { generateDocNumber } = require('../utils/docNumbers');

async function listPenarikan(req, res) {
  try {
    const { q = '', jenis = '', start_date = '', end_date = '', page = 1, limit = 15 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (jenis) { where.push('p.jenis = ?'); params.push(jenis); }
    if (start_date) { where.push('p.tanggal >= ?'); params.push(start_date); }
    if (end_date) { where.push('p.tanggal <= ?'); params.push(end_date); }
    if (q) {
      where.push('(a.nama LIKE ? OR a.no_anggota LIKE ? OR p.no_bukti LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM penarikan p INNER JOIN anggota a ON p.no_anggota = a.no_anggota ${whereSql}`,
      params
    );
    const total = Number(countRows[0].total);

    const [rows] = await pool.query(
      `SELECT p.*, a.nama, a.bagian, u.nama AS pencatat
       FROM penarikan p
       INNER JOIN anggota a ON p.no_anggota = a.no_anggota
       LEFT JOIN pengguna u ON p.dicatat_oleh = u.id_user
       ${whereSql}
       ORDER BY p.tanggal DESC, p.id_tarik DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      data: rows,
      pagination: { page: pageNum, limit: limitNum, total, total_pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    console.error('List penarikan error:', err);
    res.status(500).json({ message: 'Gagal memuat data penarikan.' });
  }
}

async function createPenarikan(req, res) {
  try {
    const {
      no_anggota,
      jenis = 'SUKARELA',
      tanggal,
      jumlah,
      hasil_periksa = 'LENGKAP',
      lampiran = 'Kartu Anggota & Formulir Penarikan Simpanan',
    } = req.body;

    if (!no_anggota || !['POKOK', 'WAJIB', 'SUKARELA'].includes(jenis)) {
      return res.status(400).json({ message: 'Data anggota dan jenis simpanan wajib diisi.' });
    }
    if (!['LENGKAP', 'SESUAI'].includes(hasil_periksa)) {
      return res.status(400).json({ message: 'Permohonan ditolak: pemeriksaan dokumen harus bernilai LENGKAP atau SESUAI.' });
    }
    const nominal = Number(jumlah);
    if (!Number.isFinite(nominal) || nominal <= 0) {
      return res.status(400).json({ message: 'Jumlah penarikan harus lebih dari 0.' });
    }

    const tgl = tanggal || new Date().toISOString().slice(0, 10);
    const file_path = req.file ? `/uploads/dokumen/${req.file.filename}` : null;

    const result = await withTransaction(async (conn) => {
      const [memberRows] = await conn.query('SELECT * FROM anggota WHERE no_anggota = ? FOR UPDATE', [no_anggota]);
      if (memberRows.length === 0) {
        const err = new Error('Anggota tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const member = memberRows[0];

      const saldoMap = await getSaldoSimpananAnggota(conn, no_anggota);
      const saldoSebelum = saldoMap[jenis];

      if (nominal > saldoSebelum) {
        const err = new Error(
          `Jumlah penarikan (Rp ${nominal.toLocaleString('id-ID')}) melebihi saldo ${jenis} yang tersedia (Rp ${saldoSebelum.toLocaleString('id-ID')}).`
        );
        err.status = 400;
        throw err;
      }

      const saldoSesudah = saldoSebelum - nominal;
      const noBukti = await generateDocNumber(conn, 'BT', tgl, 'penarikan', 'no_bukti');

      const [resTarik] = await conn.query(
        `INSERT INTO penarikan (no_anggota, jenis, tanggal, jumlah, saldo_sebelum, saldo_sesudah, no_bukti, dicatat_oleh, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [no_anggota, jenis, tgl, nominal, saldoSebelum, saldoSesudah, noBukti, req.user.id_user, Boolean(member.is_demo)]
      );
      const idTarik = resTarik.insertId;

      await conn.query(
        `INSERT INTO dokumen_masuk (no_anggota, jenis_dokumen, no_dokumen, tanggal, lampiran, file_path, hasil_periksa, diperiksa_oleh, sumber_id, is_demo)
         VALUES (?, 'Formulir Penarikan Simpanan', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [no_anggota, `DM-${noBukti}`, tgl, lampiran, file_path, hasil_periksa, req.user.id_user, idTarik, Boolean(member.is_demo)]
      );

      await conn.query(
        `INSERT INTO dokumen_keluaran (no_anggota, jenis_dokumen, no_dokumen, tanggal, tujuan, arsip, sumber_id, periode, status_persetujuan, is_demo)
         VALUES (?, 'Bukti Penarikan Simpanan', ?, ?, 'ANGGOTA', 'N', ?, ?, 'DISETUJUI', ?)`,
        [no_anggota, noBukti, tgl, idTarik, tgl.slice(0, 7), Boolean(member.is_demo)]
      );

      const kas = await catatMutasiKas(conn, {
        tanggal: tgl,
        arah: 'KELUAR',
        jumlah: nominal,
        jenis_sumber: 'PENARIKAN',
        id_sumber: idTarik,
        dicatat_oleh: req.user.id_user,
        keterangan: `Penarikan simpanan ${jenis} - ${member.nama} (${no_anggota})`,
        is_demo: Boolean(member.is_demo),
      });

      return {
        id_tarik: idTarik,
        no_bukti: noBukti,
        saldo_sebelum: saldoSebelum,
        saldo_sesudah: saldoSesudah,
        saldo_kas: kas.saldo_kas,
      };
    });

    res.status(201).json({
      message: `Penarikan simpanan berhasil dicatat (${result.no_bukti}).`,
      data: result,
    });
  } catch (err) {
    console.error('Create penarikan error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Gagal mencatat penarikan simpanan.' });
  }
}

module.exports = { listPenarikan, createPenarikan };
