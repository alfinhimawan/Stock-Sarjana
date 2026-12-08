const Joi = require('joi');
const { MAX_LIMIT } = require('../config/constants');
const { isValidDateString, isFutureDate, todayWib } = require('../utils/date.util');

function createBusinessDateSchema(label = 'Tanggal', getToday = todayWib) {
  return Joi.string()
    .trim()
    .custom((value, helpers) => {
      if (!isValidDateString(value)) {
        return helpers.error('date.invalidFormat');
      }
      if (isFutureDate(value, getToday())) {
        return helpers.error('date.futureNotAllowed');
      }
      return value;
    })
    .messages({
      'string.base': `${label} harus berupa teks berformat YYYY-MM-DD.`,
      'string.empty': `${label} wajib diisi.`,
      'any.required': `${label} wajib diisi.`,
      'date.invalidFormat': `${label} harus berupa tanggal valid berformat YYYY-MM-DD.`,
      'date.futureNotAllowed': `${label} tidak boleh melebihi hari ini (WIB).`,
    });
}

function createFilterDateSchema(label = 'Tanggal') {
  return Joi.string()
    .trim()
    .custom((value, helpers) => {
      if (!isValidDateString(value)) {
        return helpers.error('date.invalidFormat');
      }
      return value;
    })
    .messages({
      'string.base': `${label} harus berupa teks berformat YYYY-MM-DD.`,
      'date.invalidFormat': `${label} harus berupa tanggal valid berformat YYYY-MM-DD.`,
    });
}

function validateDateRange(value, helpers) {
  if (value.date_from && value.date_to && value.date_from > value.date_to) {
    return helpers.error('date.rangeInvalid');
  }
  return value;
}

function validateUniqueItemIds(items, helpers) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.item_id)) {
      return helpers.error('array.duplicateItemId');
    }
    seen.add(item.item_id);
  }
  return items;
}

const uuidIdParams = {
  params: Joi.object({
    id: Joi.string().uuid().required().messages({
      'string.guid': 'Parameter id harus berupa UUID yang valid.',
      'any.required': 'Parameter id wajib diisi.',
    }),
  }),
};

const paginationQueryFields = {
  page: Joi.number().integer().min(1).messages({
    'number.base': 'Parameter page harus berupa bilangan bulat.',
    'number.integer': 'Parameter page harus berupa bilangan bulat.',
    'number.min': 'Parameter page minimal 1.',
  }),
  limit: Joi.number().integer().min(1).max(MAX_LIMIT).messages({
    'number.base': 'Parameter limit harus berupa bilangan bulat.',
    'number.integer': 'Parameter limit harus berupa bilangan bulat.',
    'number.min': 'Parameter limit minimal 1.',
    'number.max': `Parameter limit maksimal ${MAX_LIMIT}.`,
  }),
};

const movementsList = {
  query: Joi.object({
    date_from: createFilterDateSchema('Tanggal awal'),
    date_to: createFilterDateSchema('Tanggal akhir'),
    item_id: Joi.number().integer().min(1).messages({
      'number.base': 'item_id harus berupa bilangan bulat positif.',
      'number.integer': 'item_id harus berupa bilangan bulat positif.',
      'number.min': 'item_id harus lebih dari 0.',
    }),
    type: Joi.string().valid('in', 'out').messages({
      'any.only': 'Parameter type hanya boleh bernilai in atau out.',
    }),
    ...paginationQueryFields,
  })
    .custom(validateDateRange)
    .messages({
      'date.rangeInvalid': 'date_from tidak boleh lebih besar dari date_to.',
    }),
};

const usageHistoryQuery = {
  query: Joi.object({
    days: Joi.number().integer().min(1).max(730).messages({
      'number.base': 'Parameter days harus berupa bilangan bulat.',
      'number.integer': 'Parameter days harus berupa bilangan bulat.',
      'number.min': 'Parameter days minimal 1.',
      'number.max': 'Parameter days maksimal 730.',
    }),
  }),
};

module.exports = {
  createBusinessDateSchema,
  createFilterDateSchema,
  validateDateRange,
  validateUniqueItemIds,
  uuidIdParams,
  paginationQueryFields,
  movementsList,
  usageHistoryQuery,
};
