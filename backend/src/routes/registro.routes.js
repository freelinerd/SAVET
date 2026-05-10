const express  = require('express');
const { body, validationResult } = require('express-validator');
const registroService = require('../services/registro.service');
const { protectAdmin } = require('../middleware/admin.middleware');
const { protect }      = require('../middleware/auth.middleware');
const R = require('../utils/response');
const { isValid } = require('../utils/cedula');

const router = express.Router();

// ================================================================
// RUTAS PÚBLICAS — sin token (la app las usa antes del login)
// ================================================================

/**
 * POST /api/registro/validar
 * Paso 1: Valida la cédula contra la DB de la Hermandad.
 * Devuelve el perfil precargado si existe.
 */
router.post('/validar',
  [body('cedula').custom(v => {
    if (!isValid(v)) throw new Error('Formato de cédula inválido');
    return true;
  })],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Cédula inválida', errors.array());

      const perfil = await registroService.validarCedula(req.body.cedula);
      return R.ok(res, { perfil }, 'Miembro verificado');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

/**
 * POST /api/registro/solicitar
 * Paso 2: El miembro confirma y envía la solicitud con su PIN.
 * Queda pendiente de aprobación.
 */
router.post('/solicitar',
  [
    body('cedula').custom(v => { if (!isValid(v)) throw new Error('Cédula inválida'); return true; }),
    body('pin').isLength({ min: 4, max: 4 }).isNumeric().withMessage('PIN debe ser 4 dígitos numéricos'),
    body('confirmarPin').custom((val, { req }) => {
      if (val !== req.body.pin) throw new Error('Los PINs no coinciden');
      return true;
    }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const result = await registroService.crearSolicitud(req.body.cedula, req.body.pin, ip);
      return R.ok(res, result, result.mensaje);
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

/**
 * GET /api/registro/estado/:cedula
 * La app consulta el estado de la solicitud mientras espera aprobación.
 */
router.get('/estado/:cedula', async (req, res, next) => {
  try {
    const estado = await registroService.estadoSolicitud(req.params.cedula);
    return R.ok(res, estado);
  } catch (err) { next(err); }
});

// ================================================================
// RUTAS DEL PANEL ADMIN — requieren token HVP
// ================================================================

/**
 * GET /api/registro/admin/pendientes
 * Lista todas las solicitudes (filtrable por estado).
 */
router.get('/admin/pendientes', protectAdmin, async (req, res, next) => {
  try {
    const estado = req.query.estado || 'pendiente';
    const lista  = await registroService.listarSolicitudes(estado === 'todas' ? null : estado);
    return R.ok(res, { solicitudes: lista, total: lista.length });
  } catch (err) { next(err); }
});

/**
 * POST /api/registro/admin/:id/aprobar
 * Aprueba una solicitud y crea el acceso en App_Auth.
 */
router.post('/admin/:id/aprobar', protectAdmin, async (req, res, next) => {
  try {
    const result = await registroService.aprobarSolicitud(
      req.params.id,
      req.admin.codigoHVP
    );
    return R.ok(res, result, `✅ Acceso otorgado a ${result.nombre}`);
  } catch (err) {
    if (err.statusCode) return R.fail(res, err.message, err.statusCode);
    next(err);
  }
});

/**
 * POST /api/registro/admin/:id/rechazar
 * Rechaza una solicitud con un motivo.
 */
router.post('/admin/:id/rechazar',
  protectAdmin,
  [body('motivo').notEmpty().withMessage('El motivo es requerido')],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Motivo requerido', errors.array());

      const result = await registroService.rechazarSolicitud(
        req.params.id,
        req.admin.codigoHVP,
        req.body.motivo
      );
      return R.ok(res, result, 'Solicitud rechazada');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

module.exports = router;
