const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.resolve(__dirname, '../../data');
const SQLITE_PATH = path.join(DATA_DIR, 'koperasi_local.sqlite');

const TABLE_ORDER = [
  'pengguna',
  'parameter_koperasi',
  'anggota',
  'potongan_gaji',
  'transaksi_simpanan',
  'pinjaman',
  'jadwal_angsuran',
  'pembayaran_angsuran',
  'penarikan',
  'riwayat_perubahan',
  'mutasi_kas',
  'dokumen_masuk',
  'dokumen_keluaran',
];

const SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS _sync_meta (
  meta_key TEXT PRIMARY KEY,
  meta_value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pengguna (
  id_user INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  peran TEXT NOT NULL CHECK (peran IN ('PENGURUS', 'MANAJER')),
  aktif INTEGER NOT NULL DEFAULT 1,
  preferensi_tema TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parameter_koperasi (
  kode_parameter TEXT PRIMARY KEY,
  nilai TEXT NOT NULL,
  keterangan TEXT NOT NULL,
  perlu_konfirmasi INTEGER NOT NULL DEFAULT 0,
  diubah_oleh INTEGER NULL,
  riwayat_json TEXT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (diubah_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS anggota (
  no_anggota TEXT PRIMARY KEY,
  nik TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  tempat_lahir TEXT NOT NULL,
  tgl_lahir TEXT NOT NULL,
  bagian TEXT NOT NULL,
  alamat TEXT NOT NULL,
  no_hp TEXT NOT NULL,
  foto TEXT NULL,
  tgl_daftar TEXT NOT NULL,
  berlaku_dari TEXT NOT NULL,
  berlaku_sampai TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'TERDAFTAR' CHECK (status IN ('TERDAFTAR', 'AKTIF', 'NONAKTIF')),
  pokok_lunas INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS potongan_gaji (
  id_potongan INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NOT NULL,
  periode TEXT NOT NULL,
  wajib REAL NOT NULL DEFAULT 0,
  angsuran REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  tgl_kirim TEXT NULL,
  tgl_hasil TEXT NULL,
  tgl_potong TEXT NULL,
  status TEXT NOT NULL DEFAULT 'DIKIRIM' CHECK (status IN ('DIKIRIM', 'DIPROSES', 'SELESAI')),
  dicatat_oleh INTEGER NOT NULL,
  catatan TEXT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  UNIQUE (no_anggota, periode),
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS transaksi_simpanan (
  id_simpanan INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NOT NULL,
  id_potongan INTEGER NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('POKOK', 'WAJIB', 'SUKARELA')),
  sumber TEXT NOT NULL CHECK (sumber IN ('LANGSUNG', 'POTONG_GAJI')),
  cara_setor TEXT NULL CHECK (cara_setor IS NULL OR cara_setor IN ('TUNAI', 'TRANSFER')),
  tanggal TEXT NOT NULL,
  jumlah REAL NOT NULL CHECK (jumlah > 0),
  saldo_sesudah REAL NOT NULL,
  dicatat_oleh INTEGER NOT NULL,
  no_bukti TEXT NOT NULL UNIQUE,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (id_potongan) REFERENCES potongan_gaji(id_potongan),
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS pinjaman (
  id_pinjaman INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NOT NULL,
  tgl_ajuan TEXT NOT NULL,
  jumlah_ajuan REAL NOT NULL CHECK (jumlah_ajuan > 0),
  jangka_bulan INTEGER NOT NULL CHECK (jangka_bulan >= 1 AND jangka_bulan <= 60),
  keperluan TEXT NOT NULL,
  gaji_saat_ajuan REAL NOT NULL,
  tgl_analisis TEXT NULL,
  rasio_potongan REAL NULL,
  jasa_persen REAL NULL,
  rekomendasi TEXT NULL CHECK (rekomendasi IS NULL OR rekomendasi IN ('LAYAK', 'TIDAK_LAYAK')),
  no_rekomendasi TEXT NULL UNIQUE,
  dicatat_oleh INTEGER NOT NULL,
  keputusan TEXT NULL CHECK (keputusan IS NULL OR keputusan IN ('SETUJU', 'TOLAK')),
  tgl_keputusan TEXT NULL,
  no_sk TEXT NULL UNIQUE,
  diputuskan_oleh INTEGER NULL,
  catatan_keputusan TEXT NULL,
  jumlah_disetujui REAL NULL,
  no_perjanjian TEXT NULL UNIQUE,
  cara_bayar TEXT NOT NULL DEFAULT 'POTONG_GAJI' CHECK (cara_bayar IN ('POTONG_GAJI', 'LANGSUNG')),
  tgl_cair TEXT NULL,
  no_bukti_cair TEXT NULL UNIQUE,
  sisa_pinjaman REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'DIAJUKAN' CHECK (status IN ('DIAJUKAN', 'DISETUJUI', 'DITOLAK', 'CAIR', 'LUNAS')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user),
  FOREIGN KEY (diputuskan_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS jadwal_angsuran (
  id_jadwal INTEGER PRIMARY KEY AUTOINCREMENT,
  id_pinjaman INTEGER NOT NULL,
  angsuran_ke INTEGER NOT NULL,
  jatuh_tempo TEXT NOT NULL,
  pokok REAL NOT NULL,
  jasa REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'BELUM' CHECK (status IN ('BELUM', 'LUNAS')),
  UNIQUE (id_pinjaman, angsuran_ke),
  FOREIGN KEY (id_pinjaman) REFERENCES pinjaman(id_pinjaman)
);

CREATE TABLE IF NOT EXISTS pembayaran_angsuran (
  id_bayar INTEGER PRIMARY KEY AUTOINCREMENT,
  id_jadwal INTEGER NOT NULL,
  id_potongan INTEGER NULL,
  tgl_bayar TEXT NOT NULL,
  jumlah REAL NOT NULL CHECK (jumlah > 0),
  sisa_sesudah REAL NOT NULL,
  sumber TEXT NOT NULL CHECK (sumber IN ('LANGSUNG', 'POTONG_GAJI')),
  no_kuitansi TEXT NOT NULL UNIQUE,
  dicatat_oleh INTEGER NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (id_jadwal) REFERENCES jadwal_angsuran(id_jadwal),
  FOREIGN KEY (id_potongan) REFERENCES potongan_gaji(id_potongan),
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS penarikan (
  id_tarik INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NOT NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('POKOK', 'WAJIB', 'SUKARELA')),
  tanggal TEXT NOT NULL,
  jumlah REAL NOT NULL CHECK (jumlah > 0),
  saldo_sebelum REAL NOT NULL,
  saldo_sesudah REAL NOT NULL CHECK (saldo_sesudah >= 0),
  no_bukti TEXT NOT NULL UNIQUE,
  dicatat_oleh INTEGER NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS riwayat_perubahan (
  id_ubah INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NOT NULL,
  tanggal TEXT NOT NULL,
  nama_field TEXT NOT NULL,
  nilai_lama TEXT NOT NULL,
  nilai_baru TEXT NOT NULL,
  alasan TEXT NOT NULL,
  dokumen_pendukung TEXT NOT NULL,
  no_bukti TEXT NOT NULL UNIQUE,
  dicatat_oleh INTEGER NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS mutasi_kas (
  id_kas INTEGER PRIMARY KEY AUTOINCREMENT,
  tanggal TEXT NOT NULL,
  arah TEXT NOT NULL CHECK (arah IN ('MASUK', 'KELUAR')),
  jumlah REAL NOT NULL CHECK (jumlah > 0),
  saldo_kas REAL NOT NULL CHECK (saldo_kas >= 0),
  jenis_sumber TEXT NOT NULL CHECK (jenis_sumber IN ('SIMPANAN', 'ANGSURAN', 'PENCAIRAN', 'PENARIKAN')),
  id_sumber INTEGER NOT NULL,
  dicatat_oleh INTEGER NOT NULL,
  keterangan TEXT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (dicatat_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS dokumen_masuk (
  id_masuk INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NULL,
  jenis_dokumen TEXT NOT NULL,
  no_dokumen TEXT NULL UNIQUE,
  tanggal TEXT NOT NULL,
  lampiran TEXT NOT NULL,
  file_path TEXT NULL,
  hasil_periksa TEXT NOT NULL CHECK (hasil_periksa IN ('LENGKAP', 'TIDAK_LENGKAP', 'SESUAI', 'TIDAK_SESUAI')),
  diperiksa_oleh INTEGER NOT NULL,
  sumber_id INTEGER NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (diperiksa_oleh) REFERENCES pengguna(id_user)
);

CREATE TABLE IF NOT EXISTS dokumen_keluaran (
  id_dokumen INTEGER PRIMARY KEY AUTOINCREMENT,
  no_anggota TEXT NULL,
  jenis_dokumen TEXT NOT NULL,
  no_dokumen TEXT NOT NULL UNIQUE,
  tanggal TEXT NOT NULL,
  tujuan TEXT NOT NULL CHECK (tujuan IN ('ANGGOTA', 'MANAJER')),
  arsip TEXT NOT NULL DEFAULT 'C' CHECK (arsip IN ('A', 'N', 'C')),
  sumber_id INTEGER NULL,
  periode TEXT NULL,
  status_persetujuan TEXT NOT NULL DEFAULT 'MENUNGGU' CHECK (status_persetujuan IN ('MENUNGGU', 'DISETUJUI', 'DITOLAK')),
  disetujui_oleh INTEGER NULL,
  tgl_persetujuan TEXT NULL,
  catatan_manajer TEXT NULL,
  data_snapshot TEXT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (no_anggota) REFERENCES anggota(no_anggota),
  FOREIGN KEY (disetujui_oleh) REFERENCES pengguna(id_user)
);
`;

let sqliteInstance = null;

function getSqliteDb() {
  if (sqliteInstance) return sqliteInstance;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(SQLITE_PATH);
  db.exec(SQLITE_SCHEMA);

  // Fungsi kompatibilitas MySQL
  db.function('DATE_FORMAT', (val, fmt) => {
    if (val === null || val === undefined) return null;
    const s = String(val);
    if (fmt === '%Y-%m') return s.slice(0, 7);
    if (fmt === '%Y-%m-%d') return s.slice(0, 10);
    return s;
  });
  db.function('CONCAT', { varargs: true }, (...args) =>
    args.map((a) => (a === null || a === undefined ? '' : String(a))).join('')
  );
  db.function('FIELD', { varargs: true }, (val, ...items) => {
    const idx = items.indexOf(val);
    return idx === -1 ? 0 : idx + 1;
  });

  sqliteInstance = db;
  return db;
}

function normalizeSqlForSqlite(sql) {
  return sql
    .replace(/\bFOR\s+UPDATE\b/gi, '')
    .replace(/\bTRUE\b/g, '1')
    .replace(/\bFALSE\b/g, '0');
}

function normalizeParams(params = []) {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString().slice(0, 19).replace('T', ' ');
    return p;
  });
}

function sqliteQuery(sql, params = []) {
  const db = getSqliteDb();
  const cleanSql = normalizeSqlForSqlite(sql).trim();
  const cleanParams = normalizeParams(params);

  // Deteksi SELECT / PRAGMA / WITH
  if (/^(\(?\s*SELECT|WITH|PRAGMA)\b/i.test(cleanSql)) {
    const stmt = db.prepare(cleanSql);
    const rows = stmt.all(...cleanParams).map((r) => ({ ...r }));
    return [rows, []];
  }

  const stmt = db.prepare(cleanSql);
  const info = stmt.run(...cleanParams);
  return [
    {
      insertId: Number(info.lastInsertRowid || 0),
      affectedRows: Number(info.changes || 0),
    },
    [],
  ];
}

function getMeta(key) {
  const db = getSqliteDb();
  const row = db.prepare('SELECT meta_value FROM _sync_meta WHERE meta_key = ?').get(key);
  return row ? row.meta_value : null;
}

function setMeta(key, value) {
  const db = getSqliteDb();
  db.prepare(
    'INSERT INTO _sync_meta (meta_key, meta_value) VALUES (?, ?) ON CONFLICT(meta_key) DO UPDATE SET meta_value = excluded.meta_value'
  ).run(key, String(value));
}

function toSqlValue(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'object' && !(v instanceof Date)) return JSON.stringify(v);
  if (v instanceof Date) return v.toISOString().slice(0, 19).replace('T', ' ');
  return v;
}

async function mirrorMysqlToSqlite(mysqlPool) {
  const db = getSqliteDb();
  const snapshots = {};
  for (const table of TABLE_ORDER) {
    const [rows] = await mysqlPool.query(`SELECT * FROM ${table}`);
    snapshots[table] = rows;
  }

  db.exec('PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;');
  try {
    for (const table of [...TABLE_ORDER].reverse()) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
    for (const table of TABLE_ORDER) {
      const rows = snapshots[table];
      if (!rows || rows.length === 0) continue;
      const cols = Object.keys(rows[0]);
      const placeholders = cols.map(() => '?').join(', ');
      const stmt = db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`);
      for (const row of rows) {
        stmt.run(...cols.map((c) => toSqlValue(row[c])));
      }
    }
    setMeta('pending_sync', '0');
    setMeta('last_synced_at', new Date().toISOString());
    db.exec('COMMIT; PRAGMA foreign_keys = ON;');
  } catch (err) {
    db.exec('ROLLBACK; PRAGMA foreign_keys = ON;');
    throw err;
  }
}

async function syncSqliteToMysql(mysqlPool) {
  const db = getSqliteDb();
  const snapshots = {};
  for (const table of TABLE_ORDER) {
    snapshots[table] = db.prepare(`SELECT * FROM ${table}`).all().map((r) => ({ ...r }));
  }

  const conn = await mysqlPool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of [...TABLE_ORDER].reverse()) {
      await conn.query(`DELETE FROM ${table}`);
    }
    for (const table of TABLE_ORDER) {
      const rows = snapshots[table];
      if (!rows || rows.length === 0) continue;
      const cols = Object.keys(rows[0]);
      const placeholders = cols.map(() => '?').join(', ');
      const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`;
      for (const row of rows) {
        const vals = cols.map((c) => {
          const v = row[c];
          if (v === null || v === undefined) return null;
          return v;
        });
        await conn.query(sql, vals);
      }
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();
    setMeta('pending_sync', '0');
    setMeta('last_synced_at', new Date().toISOString());
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  SQLITE_PATH,
  TABLE_ORDER,
  getSqliteDb,
  sqliteQuery,
  getMeta,
  setMeta,
  mirrorMysqlToSqlite,
  syncSqliteToMysql,
};
