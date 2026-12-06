const Joi = require('joi');
const { STOCK_IN_SOURCES } = require('../config/constants');
const {
  createBusinessDateSchema,
  createFilterDateSchema,
  validateDateRange,
  validateUniqueItemIds,
  uuidIdParams,
  paginationQueryFields,
} = require('./common.validator');

const stockInItemSchema = Joi.object({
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
  total_price: Joi.number().min(0).strict().default(0).messages({
    'number.base': 'Total harga harus berupa angka.',
    'number.min': 'Total harga tidak boleh negatif.',
  }),
});

const create = {
  body: Joi.object({
    entry_date: createBusinessDateSchema('Tanggal masuk').required(),
    supplier_name: Joi.string().trim().max(100).allow('', null).optional().messages({
      'string.base': 'Nama pemasok harus berupa teks.',
      'string.max': 'Nama pemasok maksimal 100 karakter.',
    }),
    source: Joi.string()
      .valid(STOCK_IN_SOURCES.MANUAL, STOCK_IN_SOURCES.SCAN_NOTA)
      .default(STOCK_IN_SOURCES.MANUAL)
      .messages({
        'any.only': 'Sumber stok masuk harus manual atau scan_nota.',
      }),
    ai_log_id: Joi.when('source', {
      is: STOCK_IN_SOURCES.SCAN_NOTA,
      then: Joi.string().uuid().allow(null).optional().messages({
        'string.guid': 'ai_log_id harus berupa UUID yang valid.',
      }),
      otherwise: Joi.valid(null).optional().messages({
        'any.only': 'ai_log_id hanya boleh diisi jika source adalah scan_nota.',
      }),
    }),
    note: Joi.string().trim().max(500).allow('', null).optional().messages({
      'string.base': 'Catatan harus berupa teks.',
      'string.max': 'Catatan maksimal 500 karakter.',
    }),
    is_dummy: Joi.boolean().strict().default(false).optional(),
    items: Joi.array()
      .items(stockInItemSchema)
      .min(1)
      .custom(validateUniqueItemIds)
      .required()
      .messages({
        'array.base': 'Daftar items harus berupa array.',
        'array.min': 'Minimal harus menyertakan 1 potongan ayam.',
        'array.duplicateItemId': 'Terdapat item_id duplikat dalam satu transaksi stok masuk.',
        'any.required': 'Daftar items wajib diisi.',
      }),
  }),
};

const list = {
  query: Joi.object({
    date_from: createFilterDateSchema('Tanggal awal'),
    date_to: createFilterDateSchema('Tanggal akhir'),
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

const summary = {
  query: Joi.object({
    date_from: createFilterDateSchema('Tanggal awal'),
    date_to: createFilterDateSchema('Tanggal akhir'),
    group_by: Joi.string().valid('day', 'week', 'month').default('day').messages({
      'any.only': 'Parameter group_by hanya boleh bernilai day, week, atau month.',
    }),
  })
    .custom(validateDateRange)
    .messages({
      'date.rangeInvalid': 'date_from tidak boleh lebih besar dari date_to.',
    }),
};

module.exports = {
  create,
  list,
  summary,
  getById: uuidIdParams,
};
