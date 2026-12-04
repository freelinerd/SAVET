const authService = require('../services/auth.service');
const { ok, fail, badRequest } = require('../utils/response');
const { validationResult } = require('express-validator');

const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return badRequest(res, 'Datos inválidos', errors.array());

    const { cedula, pin } = req.body;
    const result = await authService.login(cedula, pin);

    return ok(res, result, 'Inicio de sesión exitoso');
  } catch (err) {
    if (err.statusCode) return fail(res, err.message, err.statusCode);
    next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const session = await authService.renewSession(req.user.cedula);
    return ok(res, session);
  } catch (err) {
    next(err);
  }
};

module.exports = { login, getMe };
