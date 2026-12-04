const express    = require('express');
const rateLimit  = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const Emergencia   = require('../models/Emergencia');
const Telemedicina = require('../models/Telemedicina');
const AppAuth      = require('../models/AppAuth');
const { protect, requirePinChangeComplete } = require('../middleware/auth.middleware');
const { protectAdmin, checkPasswordChange, requirePermiso } = require('../middleware/admin.middleware');
const { PERMISOS } = require('../utils/permisos');
const { findMemberByCedula } = require('../services/member.service');
const R = require('../utils/response');
const { whereChoices } = require('../utils/queryChoices');
const { format } = require('../utils/cedula');
const { emitAreaUpdate } = require('../utils/realtime');
const { logAdminAction } = require('../utils/audit');

const sosLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.user?.cedula || req.ip,
  message: { ok: false, message: 'Recibimos varias alertas seguidas. El equipo ya fue notificado.' },
});

const getContactProfile = async (cedula) => {
  const [auth, miembro] = await Promise.all([
    AppAuth.findOne({ where: { cedula } }),
    findMemberByCedula(cedula),
  ]);
  return {
    nombre: miembro
      ? `${miembro.nombre} ${miembro.apellido}`.trim()
      : `${auth?.nombre || ''} ${auth?.apellido || ''}`.trim() || cedula,
    telefono: auth?.telefono || miembro?.telefono || null,
    telefono2: auth?.telefono2 || miembro?.telefono2 || null,
  };
};

// ================================================================
// EMERGENCIAS — /api/emergencias
// ================================================================
const emergenciasRouter = express.Router();

// POST /api/emergencias — miembro activa el botón SOS
emergenciasRouter.post('/', protect, sosLimiter,
  [
    body('tipo').optional({ nullable: true })
      .isIn(['medica', 'policial', 'vial', 'violencia', 'funeraria'])
      .withMessage('Tipo de emergencia inválido'),
    body('latitud').optional({ nullable: true }).isFloat({ min: -90, max: 90 }),
    body('longitud').optional({ nullable: true }).isFloat({ min: -180, max: 180 }),
    body().custom((_value, { req }) => {
      const hasLatitud = req.body.latitud !== null && req.body.latitud !== undefined;
      const hasLongitud = req.body.longitud !== null && req.body.longitud !== undefined;
      if (hasLatitud !== hasLongitud) throw new Error('Envie ambas coordenadas o ninguna');
      return true;
    }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const { tipo, latitud, longitud } = req.body;
      const hasCoordinates = latitud !== null && latitud !== undefined &&
        longitud !== null && longitud !== undefined;
      const urlMapa = hasCoordinates
        ? `https://www.google.com/maps?q=${latitud},${longitud}`
        : null;

      const alerta = await Emergencia.create({
        cedulaUsuario: req.user.cedula,
        tipo:          tipo || null,
        latitud,
        longitud,
        urlMapa,
        estado: 'activa',
      });

      // Log en consola para el equipo logístico
      console.log(`\n🚨 ALERTA SOS — ${new Date().toLocaleString('es-DO')}`);
      console.log(`   Miembro : ${req.user.cedula}`);
      console.log(`   Tipo    : ${alerta.tipo || 'sin especificar'}`);
      console.log(`   Ubicación: ${urlMapa || 'no disponible'}\n`);

      // ── 🔴 WEBSOCKETS: Emitir la alerta al Panel Web en tiempo real ──
      const contacto = await getContactProfile(req.user.cedula);
      const nombreCompleto = contacto.nombre;

      emitAreaUpdate(req, 'emergencias', 'emergencia_creada', {
        id: alerta.id,
        nombre: nombreCompleto,
        cedula: req.user.cedula,
        tipo: alerta.tipo,
        urlMapa: alerta.urlMapa,
        telefono: contacto.telefono,
        creadaEn: alerta.created_at,
      }, {
        tipo: 'critical',
        titulo: 'ALERTA SOS',
        mensaje: `${nombreCompleto} activo el boton de panico`,
        persistente: true,
      });
      // ──────────────────────────────────────────────────────────────────

      return R.created(res, {
        id:      alerta.id,
        tipo:    alerta.tipo,
        urlMapa: alerta.urlMapa,
        estado:  alerta.estado,
      }, 'Alerta de emergencia enviada. El equipo fue notificado.');
    } catch (err) { next(err); }
  }
);

// GET /api/emergencias — panel admin ve todas las alertas
emergenciasRouter.get('/',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.VER_EMERGENCIAS),
  async (req, res, next) => {
  try {
    const where = whereChoices(req.query, 'estado', 'tipo');

    const alertas = await Emergencia.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: 100,
    });

    // Enriquecer con datos del miembro
    const enriched = await Promise.all(alertas.map(async (a) => {
      const contacto = await getContactProfile(a.cedulaUsuario);
      return {
        id:              a.id,
        cedula:          format(a.cedulaUsuario),
        nombre:          contacto.nombre,
        telefono:        contacto.telefono,
        telefono2:       contacto.telefono2,
        tipo:            a.tipo,
        latitud:         a.latitud,
        longitud:        a.longitud,
        urlMapa:         a.urlMapa,
        estado:          a.estado,
        notasResolucion: a.notasResolucion,
        atendidaPor:     a.atendidaPor,
        resueltaEn:      a.resueltaEn,
        creadaEn:        a.created_at,
      };
    }));

    return R.ok(res, { alertas: enriched, total: enriched.length });
  } catch (err) { next(err); }
});

// PUT /api/emergencias/:id/resolver — admin registra la resolución
emergenciasRouter.put('/:id/resolver',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.RESOLVER_EMERGENCIAS),
  [
    body('estado').isIn(['en_atencion', 'resuelta', 'falsa_alarma']).withMessage('Estado inválido'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const alerta = await Emergencia.findByPk(req.params.id);
      if (!alerta) return R.notFound(res, 'Alerta no encontrada');

      await alerta.update({
        estado:           req.body.estado,
        notasResolucion:  req.body.notas || '',
        atendidaPor:      req.admin.codigoHVP,
        resueltaEn:       ['resuelta', 'falsa_alarma'].includes(req.body.estado)
          ? new Date()
          : null,
      });

      emitAreaUpdate(req, 'emergencias', 'emergencia_actualizada', {
        id: alerta.id,
        estado: alerta.estado,
        atendidaPor: req.admin.codigoHVP,
      }, {
        tipo: 'info',
        titulo: 'Emergencia actualizada',
        mensaje: `Alerta #${alerta.id} marcada como ${alerta.estado}`,
      });
      await logAdminAction(req, {
        accion: 'emergencia.estado',
        entidad: 'Emergencia',
        entidadId: alerta.id,
        descripcion: `Cambio emergencia #${alerta.id} a ${alerta.estado}`,
        metadata: { estado: alerta.estado, notas: req.body.notas || '' },
      });

      return R.ok(res, { id: alerta.id, estado: alerta.estado }, 'Alerta actualizada');
    } catch (err) { next(err); }
  }
);

// ================================================================
// TELEMEDICINA — /api/telemedicina
// ================================================================
const telemedicinaRouter = express.Router();

// POST /api/telemedicina — miembro solicita consulta
telemedicinaRouter.post('/', protect, requirePinChangeComplete,
  [
    body('tipoConsulta').isIn(['Videollamada', 'Llamada telefónica', 'Consulta presencial'])
      .withMessage('Tipo de consulta inválido'),
    body('descripcion').isLength({ min: 5, max: 2000 })
      .withMessage('Descripción entre 5 y 2000 caracteres'),
    body('fechaDeseada').isDate().withMessage('Fecha inválida'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const consulta = await Telemedicina.create({
        cedulaUsuario: req.user.cedula,
        tipoConsulta:  req.body.tipoConsulta,
        descripcion:   req.body.descripcion,
        fechaDeseada:  req.body.fechaDeseada,
        estado:        'pendiente',
      });

      // ── 🔴 WEBSOCKETS: Aviso silencioso de Telemedicina ──
      const miembro = await findMemberByCedula(req.user.cedula);
      const nombreCompleto = miembro ? `${miembro.nombre} ${miembro.apellido}` : req.user.cedula;

      emitAreaUpdate(req, 'telemedicina', 'telemedicina_creada', {
        id: consulta.id,
        nombre: nombreCompleto,
        tipo: req.body.tipoConsulta
      }, {
        tipo: 'info',
        titulo: 'Nueva telemedicina',
        mensaje: `${nombreCompleto} solicito ${req.body.tipoConsulta}`,
      });

      return R.created(res, {
        id:     consulta.id,
        estado: consulta.estado,
      }, 'Solicitud de consulta médica recibida. Un especialista le contactará pronto.');
    } catch (err) { next(err); }
  }
);

// GET /api/telemedicina/mis-consultas — miembro ve sus consultas
telemedicinaRouter.get('/mis-consultas', protect, requirePinChangeComplete, async (req, res, next) => {
  try {
    const consultas = await Telemedicina.findAll({
      where:  { cedulaUsuario: req.user.cedula },
      order:  [['created_at', 'DESC']],
    });
    return R.ok(res, { consultas, total: consultas.length });
  } catch (err) { next(err); }
});

// GET /api/telemedicina/admin — panel admin ve todas
telemedicinaRouter.get('/admin',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.VER_TELEMEDICINA),
  async (req, res, next) => {
  try {
    const where = whereChoices(req.query, 'estado');

    const consultas = await Telemedicina.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: 200,
    });

    const enriched = await Promise.all(consultas.map(async (c) => {
      const contacto = await getContactProfile(c.cedulaUsuario);
      return {
        ...c.toJSON(),
        cedula:   format(c.cedulaUsuario),
        nombre:   contacto.nombre,
        telefono: contacto.telefono,
      };
    }));

    return R.ok(res, { consultas: enriched, total: enriched.length });
  } catch (err) { next(err); }
});

// PUT /api/telemedicina/:id — admin confirma/asigna médico
telemedicinaRouter.put('/:id',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.GESTIONAR_TELEMEDICINA),
  [body('estado').isIn(['pendiente','confirmada','completada','cancelada']).withMessage('Estado inválido')],
  async (req, res, next) => {
    try {
      const consulta = await Telemedicina.findByPk(req.params.id);
      if (!consulta) return R.notFound(res, 'Consulta no encontrada');

      await consulta.update({
        estado:          req.body.estado,
        medicoAsignado:  req.body.medicoAsignado  || consulta.medicoAsignado,
        fechaConfirmada: req.body.fechaConfirmada || consulta.fechaConfirmada,
        horaConfirmada:  req.body.horaConfirmada  || consulta.horaConfirmada,
        linkConsulta:    req.body.linkConsulta    || consulta.linkConsulta,
        notasMedico:     req.body.notasMedico     || consulta.notasMedico,
        atendidaPor:     req.admin.codigoHVP,
      });

      emitAreaUpdate(req, 'telemedicina', 'telemedicina_actualizada', {
        id: consulta.id,
        estado: consulta.estado,
        atendidaPor: req.admin.codigoHVP,
      }, {
        tipo: 'info',
        titulo: 'Telemedicina actualizada',
        mensaje: `Consulta #${consulta.id} marcada como ${consulta.estado}`,
      });
      await logAdminAction(req, {
        accion: 'telemedicina.actualizar',
        entidad: 'Telemedicina',
        entidadId: consulta.id,
        descripcion: `Actualizo consulta #${consulta.id} a ${consulta.estado}`,
        metadata: {
          estado: consulta.estado,
          medicoAsignado: consulta.medicoAsignado,
          horaConfirmada: consulta.horaConfirmada,
        },
      });

      return R.ok(res, { consulta }, 'Consulta actualizada');
    } catch (err) { next(err); }
  }
);

module.exports = { emergenciasRouter, telemedicinaRouter };
