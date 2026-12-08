const Joi = require('joi');
const {
  createBusinessDateSchema,
  createFilterDateSchema,
  validateDateRange,
  validateUniqueItemIds,
  paginationQueryFields,
} = require('./common.validator');

const opnameItemSchema = Joi.object({
  item_id: Joi.number().integer().min(1).strict().required().messages({
    'number.base': 'item_id harus berupa bilangan bulat.',
    'number.integer': 'item_id harus berupa bilangan bulat.',
    'number.min': 'item_id minimal 1.',
    'any.required': 'item_id wajib diisi.',
  }),
  physical_stock: Joi.number().integer().min(0).strict().required().messages({
    'number.base': 'Stok fisik harus berupa bilangan bulat.',
    'number.integer': 'Stok fisik harus berupa bilangan bulat.',
    'number.min': 'Stok fisik tidak boleh negatif.',
    'any.required': 'Stok fisik wajib diisi.',
  }),
});

const create = {
  body: Joi.object({
    opname_date: createBusinessDateSchema('Tanggal opname').required(),
    note: Joi.string().trim().max(500).allow('', null).optional().messages({
      'string.base': 'Catatan harus berupa teks.',
      'string.max': 'Catatan maksimal 500 karakter.',
    }),
    notes: Joi.string().trim().max(500).allow('', null).optional().messages({
      'string.base': 'Catatan harus berupa teks.',
      'string.max': 'Catatan maksimal 500 karakter.',
    }),
    items: Joi.array()
      .items(opnameItemSchema)
      .min(1)
      .custom(validateUniqueItemIds)
      .required()
      .messages({
        'array.base': 'Daftar items harus berupa array.',
        'array.min': 'Minimal harus menyertakan 1 potongan ayam.',
        'array.duplicateItemId': 'Terdapat item_id duplikat dalam satu batch opname.',
        'any.required': 'Daftar items wajib diisi.',
      }),
  }).rename('notes', 'note', { ignoreUndefined: true, override: false }),
};

const list = {
  query: Joi.object({
    date_from: createFilterDateSchema('Tanggal awal'),
    date_to: createFilterDateSchema('Tanggal akhir'),
    ...paginationQueryFields,
  })
    .custom(validateDateRange)
    .messages({
      'date.rangeInvalid': 'date_from tidak boleh lebih besar dari date_to.',
    }),
};

const batchIdParams = {
  params: Joi.object({
    batchId: Joi.string().uuid().required().messages({
      'string.guid': 'Parameter batchId harus berupa UUID yang valid.',
      'any.required': 'Parameter batchId wajib diisi.',
    }),
  }),
};

module.exports = {
  create,
  list,
  batchIdParams,
};
