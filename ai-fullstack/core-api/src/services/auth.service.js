const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { ERROR_CODES } = require('../config/constants');
const AppError = require('../utils/app-error');
const defaultUserRepository = require('../repositories/user.repository');

// Hash dummy untuk menyamakan waktu komputasi saat username tidak ditemukan
const DUMMY_PASSWORD_HASH =
  '$2a$10$CwTycUXWue0Thq9StjUM0uJ8wJ4p1n0t4zM1oR7f0kF4v2d1G7b9W';

function createAuthService(deps = {}) {
  const userRepository = deps.userRepository || defaultUserRepository;

  async function login({ username, password }) {
    const normalizedUsername = username.trim().toLowerCase();
    const user = await userRepository.findByUsername(normalizedUsername);

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
      throw AppError.unauthorized(
        'Username atau kata sandi salah.',
        ERROR_CODES.INVALID_CREDENTIALS
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw AppError.unauthorized(
        'Username atau kata sandi salah.',
        ERROR_CODES.INVALID_CREDENTIALS
      );
    }

    // Payload minimal sesuai .antigravityrules §8 (tanpa role)
    const token = jwt.sign(
      {
        sub: user.id,
        username: user.username,
      },
      env.jwtSecret,
      {
        expiresIn: env.jwtExpiresIn,
      }
    );

    return {
      token,
      expires_in: env.jwtExpiresIn,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
      },
    };
  }

  async function getProfile(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.unauthorized(
        'Sesi login tidak valid. Silakan login kembali.',
        ERROR_CODES.UNAUTHENTICATED
      );
    }

    return {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      created_at: user.created_at,
    };
  }

  return {
    login,
    getProfile,
  };
}

module.exports = {
  createAuthService,
};
