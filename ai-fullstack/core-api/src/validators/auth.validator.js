const Joi = require('joi');

const login = {
  body: Joi.object({
    username: Joi.string().trim().min(1).max(50).required().messages({
      'string.base': 'Username harus berupa teks.',
      'string.empty': 'Username wajib diisi.',
      'string.max': 'Username maksimal 50 karakter.',
      'any.required': 'Username wajib diisi.',
    }),
    password: Joi.string().min(1).max(128).required().messages({
      'string.base': 'Kata sandi harus berupa teks.',
      'string.empty': 'Kata sandi wajib diisi.',
      'string.max': 'Kata sandi maksimal 128 karakter.',
      'any.required': 'Kata sandi wajib diisi.',
    }),
  }),
};

module.exports = {
  login,
};
