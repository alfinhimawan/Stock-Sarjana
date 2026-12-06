function ok(res, data, meta = null) {
  const payload = {
    success: true,
    data,
  };
  if (meta !== null && meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(200).json(payload);
}

function created(res, data) {
  return res.status(201).json({
    success: true,
    data,
  });
}

function paginated(res, data, { page, limit, total }) {
  return ok(res, data, {
    page,
    limit,
    total,
  });
}

function fail(res, { httpStatus = 500, code, message, details = null, requestId = null }) {
  const errorBody = {
    code,
    message,
  };

  if (details !== null && details !== undefined) {
    errorBody.details = details;
  }

  if (requestId) {
    errorBody.request_id = requestId;
  }

  return res.status(httpStatus).json({
    success: false,
    error: errorBody,
  });
}

module.exports = {
  ok,
  created,
  paginated,
  fail,
};
