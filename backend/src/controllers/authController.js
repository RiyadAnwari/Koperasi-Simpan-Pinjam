const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function login(req, res) {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username dan password wajib diisi.' });
    }

    const inputId = username.trim();
    const [rows] = await pool.query(
      'SELECT id_user, nama, username, password_hash, peran, aktif, preferensi_tema FROM pengguna WHERE LOWER(username) = LOWER(?) OR LOWER(nama) = LOWER(?) LIMIT 1',
      [inputId, inputId]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Username atau password tidak cocok.' });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Username atau password tidak cocok.' });
    }

    if (!user.aktif) {
      return res.status(403).json({ message: 'Akun tidak aktif tidak dapat masuk. Hubungi Manajer Koperasi.' });
    }

    const token = jwt.sign(
      { id_user: user.id_user, username: user.username, peran: user.peran },
      process.env.JWT_SECRET || 'koperasi_pt_abc_default_jwt_secret_2026',
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    let preferensi = null;
    if (user.preferensi_tema) {
      preferensi = typeof user.preferensi_tema === 'string' ? JSON.parse(user.preferensi_tema) : user.preferensi_tema;
    }

    res.json({
      token,
      user: {
        id_user: user.id_user,
        nama: user.nama,
        username: user.username,
        peran: user.peran,
        aktif: Boolean(user.aktif),
        preferensi_tema: preferensi,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Terjadi kesalahan saat proses login.' });
  }
}

async function me(req, res) {
  let preferensi = null;
  if (req.user.preferensi_tema) {
    preferensi = typeof req.user.preferensi_tema === 'string' ? JSON.parse(req.user.preferensi_tema) : req.user.preferensi_tema;
  }
  res.json({
    user: {
      id_user: req.user.id_user,
      nama: req.user.nama,
      username: req.user.username,
      peran: req.user.peran,
      aktif: Boolean(req.user.aktif),
      preferensi_tema: preferensi,
    },
  });
}

async function updatePreferences(req, res) {
  try {
    const prefs = req.body.preferensi_tema;
    if (!prefs || typeof prefs !== 'object') {
      return res.status(400).json({ message: 'Format preferensi tampilan tidak valid.' });
    }

    await pool.query('UPDATE pengguna SET preferensi_tema = ? WHERE id_user = ?', [
      JSON.stringify(prefs),
      req.user.id_user,
    ]);

    res.json({ message: 'Preferensi tampilan berhasil disimpan.', preferensi_tema: prefs });
  } catch (err) {
    console.error('Update prefs error:', err);
    res.status(500).json({ message: 'Gagal menyimpan preferensi tampilan.' });
  }
}

module.exports = { login, me, updatePreferences };
