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
    if (!errors.isEmpty()) return badRequest(res, 'Datos invÃ¡lidos', errors.array());

    // 1. Crear la solicitud en la base de datos (el servicio ya la devuelve enriquecida)
    const solicitud = await requestService.createRequest(req.user.cedula, req.body);

    // â”€â”€ ðŸ”´ WEBSOCKETS: Aviso silencioso de Solicitudes â”€â”€
    // Extraemos el nombre real gracias a que el service ya hizo el cruce con los Miembros
    const nombreCompleto = solicitud.miembro
      ? `${solicitud.miembro.nombre} ${solicitud.miembro.apellido}`
      : req.user.cedula;

    // Extraemos el departamento (que el service ya asignÃ³ desde la categorÃ­a)
    const departamentoAsignado = solicitud.departamento ||
                                (solicitud.categoria ? solicitud.categoria.departamento : 'General');

    // Emitimos el evento a todos los administradores conectados
    if (req.io) {
      req.io.emit('nueva_solicitud', {
        id: solicitud.id,
        nombre: nombreCompleto,
        departamento: departamentoAsignado
      });
    }
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    return created(res, { solicitud }, 'Solicitud enviada exitosamente');
  } catch (err) {
    if (err.statusCode) return fail(res, err.message, err.statusCode);
    next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return badRequest(res, 'Datos invÃ¡lidos', errors.array());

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