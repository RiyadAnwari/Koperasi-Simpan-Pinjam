const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: 'Sesi tidak ditemukan. Silakan login terlebih dahulu.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'koperasi_pt_abc_default_jwt_secret_2026');
    const [rows] = await pool.query(
      'SELECT id_user, nama, username, peran, aktif, preferensi_tema FROM pengguna WHERE id_user = ?',
      [decoded.id_user]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Pengguna tidak valid.' });
    }

    const user = rows[0];
    if (!user.aktif) {
      return res.status(403).json({ message: 'Akun tidak aktif tidak dapat mengakses sistem. Hubungi Manajer Koperasi.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token tidak valid atau telah kedaluwarsa.' });
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Autentikasi diperlukan.' });
    }
    if (!allowedRoles.includes(req.user.peran)) {
      return res.status(403).json({
        message: `Akses ditolak. Fitur ini hanya tersedia untuk peran: ${allowedRoles.join(' / ')}.`,
      });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
