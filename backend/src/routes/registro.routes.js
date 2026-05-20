const express  = require('express');
const { body, validationResult } = require('express-validator');
const registroService = require('../services/registro.service');
const { protectAdmin, checkPasswordChange, requirePermiso } = require('../middleware/admin.middleware');
const { PERMISOS } = require('../utils/permisos');
const R = require('../utils/response');
const { isValid } = require('../utils/cedula');
const { emitAreaUpdate } = require('../utils/realtime');
const { logAdminAction } = require('../utils/audit');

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
/**
 * POST /api/registro/enviar-codigo
 * Envia un codigo SMS al telefono registrado en la Hermandad.
 */
router.post('/enviar-codigo',
  [body('cedula').custom(v => {
    if (!isValid(v)) throw new Error('Formato de cedula invalido');
    return true;
  })],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Cedula invalida', errors.array());

      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const result = await registroService.solicitarCodigo(req.body.cedula, ip);
      return R.ok(res, result, result.mensaje);
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

/**
 * POST /api/registro/confirmar
 * Verifica el codigo SMS y crea el acceso movil de inmediato.
 */
router.post('/confirmar',
  [
    body('cedula').custom(v => { if (!isValid(v)) throw new Error('Cedula invalida'); return true; }),
    body('codigo').isLength({ min: 6, max: 6 }).isNumeric().withMessage('Codigo debe tener 6 digitos'),
    body('pin').isLength({ min: 4, max: 4 }).isNumeric().withMessage('PIN debe ser 4 digitos numericos'),
    body('confirmarPin').custom((val, { req }) => {
      if (val !== req.body.pin) throw new Error('Los PINs no coinciden');
      return true;
    }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invalidos', errors.array());

      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const result = await registroService.confirmarCodigoYCrearCuenta(
        req.body.cedula,
        req.body.codigo,
        req.body.pin,
        ip
      );

      emitAreaUpdate(req, 'usuarios_app', 'usuario_app_actualizado', {
        cedula: result.cedula,
        accion: 'registro_verificado_por_sms',
      }, {
        tipo: 'success',
        titulo: 'Nuevo acceso movil',
        mensaje: `Cuenta movil creada para ${result.nombre || result.cedula}`,
      });

      return R.ok(res, result, result.mensaje);
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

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
      emitAreaUpdate(req, 'registros', 'registro_creado', {
        id: result.id,
        cedula: result.cedula,
      }, {
        tipo: 'info',
        titulo: 'Nuevo registro',
        mensaje: `Nueva solicitud de registro: ${result.cedula}`,
      });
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
router.get('/admin/pendientes',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.VER_REGISTROS),
  async (req, res, next) => {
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
router.post('/admin/:id/aprobar',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.APROBAR_REGISTROS),
  async (req, res, next) => {
  try {
    const result = await registroService.aprobarSolicitud(
      req.params.id,
      req.admin.codigoHVP
    );
    emitAreaUpdate(req, 'registros', 'registro_actualizado', {
      id: req.params.id,
      estado: 'aprobado',
      cedula: result.cedula,
      nombre: result.nombre,
    }, {
      tipo: 'success',
      titulo: 'Registro aprobado',
      mensaje: `Acceso otorgado a ${result.nombre}`,
    });
    emitAreaUpdate(req, 'usuarios_app', 'usuario_app_actualizado', {
      cedula: result.cedula,
      accion: 'creado_por_registro',
    });
    await logAdminAction(req, {
      accion: 'registro.aprobar',
      entidad: 'RegistroSolicitud',
      entidadId: req.params.id,
      descripcion: `Aprobo registro de ${result.nombre}`,
      metadata: { cedula: result.cedula, nombre: result.nombre },
    });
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
  checkPasswordChange,
  requirePermiso(PERMISOS.APROBAR_REGISTROS),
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
      emitAreaUpdate(req, 'registros', 'registro_actualizado', {
        id: req.params.id,
        estado: 'rechazado',
      }, {
        tipo: 'warning',
        titulo: 'Registro rechazado',
        mensaje: 'Una solicitud de registro fue rechazada',
      });
      await logAdminAction(req, {
        accion: 'registro.rechazar',
        entidad: 'RegistroSolicitud',
        entidadId: req.params.id,
        descripcion: 'Rechazo una solicitud de registro',
        metadata: { motivo: req.body.motivo },
      });
      return R.ok(res, result, 'Solicitud rechazada');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

module.exports = router;
