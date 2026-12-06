const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { ERROR_CODES } = require('../config/constants');
const AppError = require('../utils/app-error');

function authMiddleware(req, _res, next) {
  const authHeader = req.get('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(
      AppError.unauthorized('Token autentikasi diperlukan untuk mengakses endpoint ini.', ERROR_CODES.UNAUTHENTICATED)
    );
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return next(
      AppError.unauthorized('Token autentikasi tidak boleh kosong.', ERROR_CODES.UNAUTHENTICATED)
    );
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);

    if (!decoded || typeof decoded !== 'object' || !decoded.sub || !decoded.username) {
      return next(
        AppError.unauthorized('Token autentikasi tidak valid.', ERROR_CODES.UNAUTHENTICATED)
      );
    }

    req.user = {
      id: decoded.sub,
      username: decoded.username,
    };

    return next();
  } catch (err) {
    if (err && err.name === 'TokenExpiredError') {
      return next(
        AppError.unauthorized(
          'Sesi login telah berakhir. Silakan login kembali.',
          ERROR_CODES.TOKEN_EXPIRED
        )
      );
    }

    return next(
      AppError.unauthorized('Token autentikasi tidak valid.', ERROR_CODES.UNAUTHENTICATED)
    );
  }
}

module.exports = authMiddleware;
