const Joi = require('joi');

// Parameter :key menerima 'total' atau item_id bilangan bulat positif (sesuai items.id SMALLSERIAL)
const thresholdKeySchema = Joi.string()
  .trim()
  .pattern(/^(total|[1-9]\d*)$/)
  .required()
  .messages({
    'string.base': 'Parameter key harus berupa total atau item_id bilangan bulat positif.',
    'string.empty': 'Parameter key wajib diisi.',
    'string.pattern.base': 'Parameter key harus bernilai total atau item_id bilangan bulat positif.',
    'any.required': 'Parameter key wajib diisi.',
  });

const keyParams = {
  params: Joi.object({
    key: thresholdKeySchema,
  }),
};

const update = {
  params: Joi.object({
    key: thresholdKeySchema,
  }),
  body: Joi.object({
    min_stock: Joi.number().integer().min(0).strict().required().messages({
      'number.base': 'min_stock harus berupa bilangan bulat.',
      'number.integer': 'min_stock harus berupa bilangan bulat.',
      'number.min': 'min_stock tidak boleh negatif.',
      'any.required': 'min_stock wajib diisi.',
    }),
  }),
};

module.exports = {
  keyParams,
  update,
};
