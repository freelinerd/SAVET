const requestService = require('../services/request.service');
const { ok, created, fail, badRequest } = require('../utils/response');
const { validationResult } = require('express-validator');

const getRequests = async (req, res, next) => {
  try {
    const requests = await requestService.getRequests(req.user, req.query);
    return ok(res, { requests, total: requests.length });
  } catch (err) { next(err); }
};

const createRequest = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return badRequest(res, 'Datos inválidos', errors.array());

    const solicitud = await requestService.createRequest(req.user.cedula, req.body);
    return created(res, { solicitud }, 'Solicitud enviada exitosamente');
  } catch (err) {
    if (err.statusCode) return fail(res, err.message, err.statusCode);
    next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return badRequest(res, 'Datos inválidos', errors.array());

    const solicitud = await requestService.updateStatus(req.params.id, req.user.cedula, req.body);
    return ok(res, { solicitud }, 'Estado actualizado');
  } catch (err) {
    if (err.statusCode) return fail(res, err.message, err.statusCode);
    next(err);
  }
};

const getStats = async (req, res, next) => {
  try {
    const stats = await requestService.getStats();
    return ok(res, stats);
  } catch (err) { next(err); }
};

module.exports = { getRequests, createRequest, updateStatus, getStats };