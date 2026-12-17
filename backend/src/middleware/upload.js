const multer = require('multer');
const path = require('path');
const fs = require('fs');

const fotoDir = path.resolve(__dirname, '../../uploads/foto');
const dokDir = path.resolve(__dirname, '../../uploads/dokumen');
fs.mkdirSync(fotoDir, { recursive: true });
fs.mkdirSync(dokDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'foto') cb(null, fotoDir);
    else cb(null, dokDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeBase = (file.fieldname || 'file').replace(/[^a-zA-Z0-9_-]/g, '');
    cb(null, `${safeBase}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!allowed.includes(ext)) {
    return cb(new Error('Format berkas tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.'));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

module.exports = { upload };
