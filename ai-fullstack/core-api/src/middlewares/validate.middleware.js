const AppError = require('../utils/app-error');
const { ERROR_CODES } = require('../config/constants');

function validate(schemas = {}) {
  return function validateRequest(req, _res, next) {
    const details = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const { value, error } = schema.validate(req[target], {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });

      if (error) {
        for (const item of error.details) {
          details.push({
            field: item.path.join('.') || target,
            message: item.message,
          });
        }
      } else {
        req[target] = value;
      }
    }

    if (details.length > 0) {
      return next(
        AppError.badRequest('Data yang dikirim tidak valid.', details, ERROR_CODES.VALIDATION_ERROR)
      );
    }

    return next();
  };
}

module.exports = validate;
