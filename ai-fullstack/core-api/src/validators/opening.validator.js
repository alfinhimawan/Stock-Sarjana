const Joi = require('joi');
const { createBusinessDateSchema, validateUniqueItemIds } = require('./common.validator');

const openingItemSchema = Joi.object({
  item_id: Joi.number().integer().min(1).strict().required().messages({
    'number.base': 'item_id harus berupa bilangan bulat.',
    'number.integer': 'item_id harus berupa bilangan bulat.',
    'number.min': 'item_id minimal 1.',
    'any.required': 'item_id wajib diisi.',
  }),
  quantity: Joi.number().integer().min(0).strict().required().messages({
    'number.base': 'Jumlah stok awal harus berupa bilangan bulat.',
    'number.integer': 'Jumlah stok awal harus berupa bilangan bulat.',
    'number.min': 'Jumlah stok awal tidak boleh negatif.',
    'any.required': 'Jumlah stok awal wajib diisi.',
  }),
});

const upsert = {
  body: Joi.object({
    effective_date: createBusinessDateSchema('Tanggal efektif').required(),
    items: Joi.array()
      .items(openingItemSchema)
      .min(1)
      .custom(validateUniqueItemIds)
      .required()
      .messages({
        'array.base': 'Daftar items harus berupa array.',
        'array.min': 'Minimal harus menyertakan 1 potongan ayam.',
        'array.duplicateItemId': 'Terdapat item_id duplikat dalam daftar stok awal.',
        'any.required': 'Daftar items wajib diisi.',
      }),
  }),
};

module.exports = {
  upsert,
};
