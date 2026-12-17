const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const {
  SQLITE_PATH,
  getSqliteDb,
  sqliteQuery,
  getMeta,
  setMeta,
  mirrorMysqlToSqlite,
  syncSqliteToMysql,
} = require('./sqliteDb');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const mysqlPool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'koperasi_pt_abc',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2500,
  decimalNumbers: true,
  dateStrings: true,
});

const CONN_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'ECONNRESET',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
]);

let storageMode = 'mysql'; // 'mysql' | 'local_disk'
let lastMysqlError = null;
let mirrorTimer = null;

function isConnError(err) {
  if (!err) return false;
  if (CONN_ERROR_CODES.has(err.code)) return true;
  if (err.errors && Array.isArray(err.errors)) {
    return err.errors.some((e) => CONN_ERROR_CODES.has(e.code));
  }
  return false;
}

function isWriteSql(sql) {
  return /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(String(sql || ''));
}

function scheduleMirrorToDisk() {
  if (mirrorTimer) clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(async () => {
    if (storageMode !== 'mysql') return;
    try {
      await mirrorMysqlToSqlite(mysqlPool);
    } catch {
      // ignore background mirror hiccup
    }
  }, 250);
}

const sqliteConnAdapter = {
  async query(sql, params = []) {
    const res = sqliteQuery(sql, params);
    if (isWriteSql(sql)) {
      setMeta('pending_sync', '1');
    }
    return res;
  },
};

const pool = {
  async query(sql, params = []) {
    if (storageMode === 'mysql') {
      try {
        const res = await mysqlPool.query(sql, params);
        if (isWriteSql(sql)) scheduleMirrorToDisk();
        return res;
      } catch (err) {
        if (!isConnError(err)) throw err;
        storageMode = 'local_disk';
        lastMysqlError = err.code || err.message;
        console.warn('[DB] Koneksi MySQL terputus, beralih ke penyimpanan disk lokal:', lastMysqlError);
      }
    }
    return sqliteConnAdapter.query(sql, params);
  },
};

async function withTransaction(callback) {
  if (storageMode === 'mysql') {
    let conn;
    try {
      conn = await mysqlPool.getConnection();
    } catch (err) {
      if (!isConnError(err)) throw err;
      storageMode = 'local_disk';
      lastMysqlError = err.code || err.message;
      console.warn('[DB] MySQL tidak tersedia, menjalankan transaksi di penyimpanan disk lokal.');
    }

    if (conn) {
      try {
        await conn.beginTransaction();
        const result = await callback(conn);
        await conn.commit();
        scheduleMirrorToDisk();
        return result;
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw err;
      } finally {
        conn.release();
      }
    }
  }

  // Transaksi atomik pada disk lokal SQLite
  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = await callback(sqliteConnAdapter);
    db.exec('COMMIT;');
    setMeta('pending_sync', '1');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

async function ensureMysqlDatabase() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    connectTimeout: 2500,
    multipleStatements: true,
  });
  try {
    const dbName = process.env.DB_NAME || 'koperasi_pt_abc';
    const [dbs] = await conn.query('SHOW DATABASES LIKE ?', [dbName]);
    if (dbs.length === 0) {
      const schemaSql = fs.readFileSync(path.resolve(__dirname, '../../../database/schema.sql'), 'utf8');
      await conn.query(schemaSql);
    } else {
      await conn.query(`USE \`${dbName}\``);
      const [tbls] = await conn.query("SHOW TABLES LIKE 'pengguna'");
      if (tbls.length === 0) {
        const schemaSql = fs.readFileSync(path.resolve(__dirname, '../../../database/schema.sql'), 'utf8');
        await conn.query(schemaSql);
      }
    }
  } finally {
    await conn.end();
  }
}

async function initStorage(seedFn = null) {
  getSqliteDb(); // Pastikan file disk lokal selalu siap

  try {
    await ensureMysqlDatabase();
    await mysqlPool.query('SELECT 1');
    storageMode = 'mysql';
    lastMysqlError = null;

    // Jika ada perubahan offline di disk lokal, sinkronkan ke MySQL
    if (getMeta('pending_sync') === '1') {
      await syncSqliteToMysql(mysqlPool);
      console.log('[DB] Perubahan offline dari disk lokal berhasil disinkronkan ke MySQL.');
    } else {
      const [users] = await mysqlPool.query('SELECT COUNT(*) AS c FROM pengguna');
      if (Number(users[0].c) === 0 && seedFn) {
        await withTransaction(async (conn) => seedFn(conn));
      }
      await mirrorMysqlToSqlite(mysqlPool);
    }
    console.log('[DB] Mode aktif: MySQL (tercermin ke disk lokal:', SQLITE_PATH, ')');
  } catch (err) {
    storageMode = 'local_disk';
    lastMysqlError = err.code || err.message;
    const [users] = sqliteQuery('SELECT COUNT(*) AS c FROM pengguna');
    if (Number(users[0].c) === 0 && seedFn) {
      await withTransaction(async (conn) => seedFn(conn));
      setMeta('pending_sync', '1');
    }
    console.warn('[DB] MySQL tidak terhubung. Mode aktif: Penyimpanan Disk Lokal (', SQLITE_PATH, ')');
  }
}

async function tryReconnectAndSync() {
  try {
    await ensureMysqlDatabase();
    await mysqlPool.query('SELECT 1');
    storageMode = 'mysql';
    lastMysqlError = null;
    if (getMeta('pending_sync') === '1') {
      await syncSqliteToMysql(mysqlPool);
    } else {
      await mirrorMysqlToSqlite(mysqlPool);
    }
    return { synced: true, mode: storageMode };
  } catch (err) {
    storageMode = 'local_disk';
    lastMysqlError = err.code || err.message;
    return { synced: false, mode: storageMode, error: lastMysqlError };
  }
}

function getStorageStatus() {
  return {
    mode: storageMode,
    mysql_connected: storageMode === 'mysql',
    local_disk_file: SQLITE_PATH,
    pending_sync: getMeta('pending_sync') === '1',
    last_synced_at: getMeta('last_synced_at'),
    last_mysql_error: lastMysqlError,
  };
}

module.exports = {
  pool,
  mysqlPool,
  withTransaction,
  initStorage,
  tryReconnectAndSync,
  getStorageStatus,
};
