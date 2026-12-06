const { ok } = require('../utils/api-response');
const asyncHandler = require('../utils/async-handler');
const { createAuthService } = require('../services/auth.service');

function createAuthController(authDeps = {}) {
  const authService = createAuthService(authDeps);

  const login = asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    return ok(res, result);
  });

  const me = asyncHandler(async (req, res) => {
    const profile = await authService.getProfile(req.user.id);
    return ok(res, profile);
  });

  return {
    login,
    me,
  };
}

module.exports = {
  createAuthController,
};
