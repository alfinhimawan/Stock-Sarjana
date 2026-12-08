const Joi = require('joi');
const { DEFAULT_HORIZON_DAYS, MAX_HORIZON_DAYS } = require('../config/constants');
const { paginationQueryFields } = require('./common.validator');

const purchase = {
  query: Joi.object({
    horizon_days: Joi.number()
      .integer()
      .min(1)
      .max(MAX_HORIZON_DAYS)
      .default(DEFAULT_HORIZON_DAYS)
      .messages({
        'number.base': `Parameter horizon_days harus berupa bilangan bulat antara 1 sampai ${MAX_HORIZON_DAYS}.`,
        'number.integer': `Parameter horizon_days harus berupa bilangan bulat antara 1 sampai ${MAX_HORIZON_DAYS}.`,
        'number.min': 'Parameter horizon_days minimal 1 hari.',
        'number.max': `Parameter horizon_days maksimal ${MAX_HORIZON_DAYS} hari.`,
      }),
  }),
};

const list = {
  query: Joi.object({
    ...paginationQueryFields,
  }),
};

module.exports = {
  purchase,
  list,
};
