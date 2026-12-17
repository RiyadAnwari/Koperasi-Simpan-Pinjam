/**
 * Layanan Kas Koperasi (mutasi_kas)
 * Menjamin saldo kas terpusat konsisten dan tidak pernah negatif.
 */

async function getSaldoKas(conn) {
  const [rows] = await conn.query(
    'SELECT saldo_kas FROM mutasi_kas ORDER BY id_kas DESC LIMIT 1'
  );
  return rows.length > 0 ? Number(rows[0].saldo_kas) : 0;
}

async function catatMutasiKas(conn, { tanggal, arah, jumlah, jenis_sumber, id_sumber, dicatat_oleh, keterangan, is_demo = false }) {
  const nominal = Number(jumlah);
  if (!Number.isFinite(nominal) || nominal <= 0) {
    const err = new Error('Nilai mutasi kas harus lebih dari 0.');
    err.status = 400;
    throw err;
  }

  // Kunci baris terakhir untuk mencegah race condition saldo kas
  const [lastRows] = await conn.query(
    'SELECT saldo_kas FROM mutasi_kas ORDER BY id_kas DESC LIMIT 1 FOR UPDATE'
  );
  const currentSaldo = lastRows.length > 0 ? Number(lastRows[0].saldo_kas) : 0;
  const nextSaldo = arah === 'MASUK' ? currentSaldo + nominal : currentSaldo - nominal;

  if (nextSaldo < 0) {
    const err = new Error(
      `Saldo kas koperasi tidak mencukupi. Saldo kas saat ini Rp ${currentSaldo.toLocaleString('id-ID')}, dibutuhkan Rp ${nominal.toLocaleString('id-ID')}.`
    );
    err.status = 400;
    throw err;
  }

  const [res] = await conn.query(
    `INSERT INTO mutasi_kas (tanggal, arah, jumlah, saldo_kas, jenis_sumber, id_sumber, dicatat_oleh, keterangan, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [tanggal, arah, nominal, nextSaldo, jenis_sumber, id_sumber, dicatat_oleh, keterangan || null, Boolean(is_demo)]
  );

  return { id_kas: res.insertId, saldo_kas: nextSaldo };
}

module.exports = { getSaldoKas, catatMutasiKas };
