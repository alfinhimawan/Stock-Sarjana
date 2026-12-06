const crypto = require('crypto');

const SAFE_REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

function requestIdMiddleware(req, res, next) {
  const incomingId = req.get('X-Request-Id');
  const requestId =
    incomingId && SAFE_REQUEST_ID_REGEX.test(incomingId) ? incomingId : crypto.randomUUID();

  req.id = requestId;
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  return next();
}

module.exports = requestIdMiddleware;
