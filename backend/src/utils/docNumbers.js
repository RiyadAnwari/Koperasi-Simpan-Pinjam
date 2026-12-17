/**
 * Generator nomor dokumen unik & nomor anggota 8 digit
 */

async function generateNoAnggota(conn) {
  for (let i = 0; i < 20; i++) {
    const num = String(Math.floor(10000000 + Math.random() * 90000000));
    const [rows] = await conn.query('SELECT 1 FROM anggota WHERE no_anggota = ?', [num]);
    if (rows.length === 0) return num;
  }
  throw new Error('Gagal menghasilkan nomor anggota 8 digit yang unik.');
}

async function generateDocNumber(conn, prefix, tanggal, tableName, columnName) {
  const d = (tanggal || new Date().toISOString().slice(0, 10)).slice(0, 7); // YYYY-MM
  const [yyyy, mm] = d.split('-');
  const likePrefix = `${prefix}/${yyyy}/${mm}/%`;

  const [rows] = await conn.query(
    `SELECT ${columnName} AS code FROM ${tableName} WHERE ${columnName} LIKE ? ORDER BY ${columnName} DESC LIMIT 1`,
    [likePrefix]
  );

  let nextSeq = 1;
  if (rows.length > 0 && rows[0].code) {
    const parts = rows[0].code.split('/');
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(lastNum)) nextSeq = lastNum + 1;
  }

  return `${prefix}/${yyyy}/${mm}/${String(nextSeq).padStart(3, '0')}`;
}

module.exports = { generateNoAnggota, generateDocNumber };
