const multer = require('multer');
const {
  ALLOWED_RECEIPT_MIMES,
  ERROR_CODES,
  MAX_RECEIPT_BYTES,
} = require('../config/constants');
const AppError = require('../utils/app-error');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RECEIPT_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!file || !ALLOWED_RECEIPT_MIMES.includes(file.mimetype)) {
      return cb(
        AppError.badRequest(
          'Tipe file tidak didukung. Unggah foto nota berformat JPEG, PNG, atau WEBP.',
          { allowed_types: ALLOWED_RECEIPT_MIMES },
          ERROR_CODES.UNSUPPORTED_FILE_TYPE
        )
      );
    }
    return cb(null, true);
  },
});

function uploadImageMiddleware(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.name === 'MulterError' && err.code === 'LIMIT_FILE_SIZE') {
        return next(
          AppError.badRequest(
            'Ukuran foto nota melebihi batas maksimum 5 MB.',
            { max_bytes: MAX_RECEIPT_BYTES },
            ERROR_CODES.FILE_TOO_LARGE
          )
        );
      }
      return next(err);
    }

    if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
      return next(
        AppError.badRequest(
          'File foto nota (field: image) wajib diunggah.',
          [{ field: 'image', message: 'File foto nota wajib diunggah.' }],
          ERROR_CODES.VALIDATION_ERROR
        )
      );
    }

    return next();
  });
}

module.exports = uploadImageMiddleware;
