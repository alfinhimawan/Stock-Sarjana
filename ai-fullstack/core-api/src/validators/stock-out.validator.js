const Joi = require('joi');
const { SHIFTS } = require('../config/constants');
const {
  createBusinessDateSchema,
  createFilterDateSchema,
  validateDateRange,
  validateUniqueItemIds,
  uuidIdParams,
  paginationQueryFields,
} = require('./common.validator');

const stockOutItemSchema = Joi.object({
  item_id: Joi.number().integer().min(1).strict().required().messages({
    'number.base': 'item_id harus berupa bilangan bulat.',
    'number.integer': 'item_id harus berupa bilangan bulat.',
    'number.min': 'item_id minimal 1.',
    'any.required': 'item_id wajib diisi.',
  }),
  quantity: Joi.number().integer().min(1).strict().required().messages({
    'number.base': 'Jumlah harus berupa bilangan bulat lebih dari 0.',
    'number.integer': 'Jumlah harus berupa bilangan bulat lebih dari 0.',
    'number.min': 'Jumlah harus bilangan bulat lebih dari 0.',
    'any.required': 'Jumlah wajib diisi.',
  }),
});

const create = {
  body: Joi.object({
    usage_date: createBusinessDateSchema('Tanggal keluar').required(),
    shift: Joi.number()
      .integer()
      .valid(...SHIFTS)
      .strict()
      .required()
      .messages({
        'number.base': 'Shift harus berupa angka 1 atau 2.',
        'number.integer': 'Shift harus berupa bilangan bulat 1 atau 2.',
        'any.only': 'Shift hanya boleh bernilai 1 atau 2.',
        'any.required': 'Shift wajib diisi.',
      }),
    note: Joi.string().trim().max(500).allow('', null).optional().messages({
      'string.base': 'Catatan harus berupa teks.',
      'string.max': 'Catatan maksimal 500 karakter.',
    }),
    is_dummy: Joi.boolean().strict().default(false).optional(),
    items: Joi.array()
      .items(stockOutItemSchema)
      .min(1)
      .custom(validateUniqueItemIds)
      .required()
      .messages({
        'array.base': 'Daftar items harus berupa array.',
        'array.min': 'Minimal harus menyertakan 1 potongan ayam.',
        'array.duplicateItemId': 'Terdapat item_id duplikat dalam satu transaksi stok keluar.',
        'any.required': 'Daftar items wajib diisi.',
      }),
  }),
};

const list = {
  query: Joi.object({
    date_from: createFilterDateSchema('Tanggal awal'),
    date_to: createFilterDateSchema('Tanggal akhir'),
    shift: Joi.number()
      .integer()
      .valid(...SHIFTS)
      .messages({
        'number.base': 'Parameter shift harus berupa angka 1 atau 2.',
        'any.only': 'Parameter shift hanya boleh bernilai 1 atau 2.',
      }),
    item_id: Joi.number().integer().min(1).messages({
      'number.base': 'item_id harus berupa bilangan bulat positif.',
      'number.integer': 'item_id harus berupa bilangan bulat positif.',
      'number.min': 'item_id harus lebih dari 0.',
    }),
    ...paginationQueryFields,
  })
    .custom(validateDateRange)
    .messages({
      'date.rangeInvalid': 'date_from tidak boleh lebih besar dari date_to.',
    }),
};

module.exports = {
  create,
  list,
  getById: uuidIdParams,
};
