const express    = require('express');
const { body, validationResult } = require('express-validator');
const Emergencia   = require('../models/Emergencia');
const Telemedicina = require('../models/Telemedicina');
const { protect }      = require('../middleware/auth.middleware');
const { protectAdmin, checkPasswordChange, requirePermiso } = require('../middleware/admin.middleware');
const { PERMISOS } = require('../utils/permisos');
const { findMemberByCedula } = require('../services/member.service');
const R = require('../utils/response');
const { format } = require('../utils/cedula');
const { emitAreaUpdate } = require('../utils/realtime');
const { logAdminAction } = require('../utils/audit');

// ================================================================
// EMERGENCIAS â€” /api/emergencias
// ================================================================
const emergenciasRouter = express.Router();

// POST /api/emergencias â€” miembro activa el botÃ³n SOS
emergenciasRouter.post('/', protect,
  [
    body('latitud').isFloat().withMessage('Latitud invÃ¡lida'),
    body('longitud').isFloat().withMessage('Longitud invÃ¡lida'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invÃ¡lidos', errors.array());

      const { latitud, longitud } = req.body;
      const urlMapa = `https://www.google.com/maps?q=${latitud},${longitud}`;

      const alerta = await Emergencia.create({
        cedulaUsuario: req.user.cedula,
        latitud,
        longitud,
        urlMapa,
        estado: 'activa',
      });

      // Log en consola para el equipo logÃ­stico
      console.log(`\nðŸš¨ ALERTA SOS â€” ${new Date().toLocaleString('es-DO')}`);
      console.log(`   Miembro : ${req.user.cedula}`);
      console.log(`   UbicaciÃ³n: ${urlMapa}\n`);

      // â”€â”€ ðŸ”´ WEBSOCKETS: Emitir la alerta al Panel Web en tiempo real â”€â”€
      const miembro = await findMemberByCedula(req.user.cedula);
      const nombreCompleto = miembro ? `${miembro.nombre} ${miembro.apellido}` : req.user.cedula;

      emitAreaUpdate(req, 'emergencias', 'emergencia_creada', {
        id: alerta.id,
        nombre: nombreCompleto,
        cedula: req.user.cedula,
        urlMapa: alerta.urlMapa,
        creadaEn: alerta.created_at,
      }, {
        tipo: 'critical',
        titulo: 'ALERTA SOS',
        mensaje: `${nombreCompleto} activo el boton de panico`,
        persistente: true,
      });
      // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

      return R.created(res, {
        id:      alerta.id,
        urlMapa: alerta.urlMapa,
        estado:  alerta.estado,
      }, 'Alerta de emergencia enviada. El equipo fue notificado.');
    } catch (err) { next(err); }
  }
);

// GET /api/emergencias â€” panel admin ve todas las alertas
emergenciasRouter.get('/',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.VER_EMERGENCIAS),
  async (req, res, next) => {
  try {
    const { estado } = req.query;
    const where = estado ? { estado } : {};

    const alertas = await Emergencia.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: 100,
    });

    // Enriquecer con datos del miembro
    const enriched = await Promise.all(alertas.map(async (a) => {
      const miembro = await findMemberByCedula(a.cedulaUsuario);
      return {
        id:              a.id,
        cedula:          format(a.cedulaUsuario),
        nombre:          miembro ? `${miembro.nombre} ${miembro.apellido}` : a.cedulaUsuario,
        telefono:        miembro?.telefono || null,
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

// PUT /api/emergencias/:id/resolver â€” admin registra la resoluciÃ³n
emergenciasRouter.put('/:id/resolver',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.RESOLVER_EMERGENCIAS),
  [
    body('estado').isIn(['en_atencion', 'resuelta', 'falsa_alarma']).withMessage('Estado invÃ¡lido'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invÃ¡lidos', errors.array());

      const alerta = await Emergencia.findByPk(req.params.id);
      if (!alerta) return R.notFound(res, 'Alerta no encontrada');

      await alerta.update({
        estado:           req.body.estado,
        notasResolucion:  req.body.notas || '',
        atendidaPor:      req.admin.codigoHVP,
        resueltaEn:       new Date(),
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
// TELEMEDICINA â€” /api/telemedicina
// ================================================================
const telemedicinaRouter = express.Router();

// POST /api/telemedicina â€” miembro solicita consulta
telemedicinaRouter.post('/', protect,
  [
    body('tipoConsulta').isIn(['Videollamada', 'Llamada telefÃ³nica', 'Consulta presencial'])
      .withMessage('Tipo de consulta invÃ¡lido'),
    body('descripcion').isLength({ min: 5, max: 2000 })
      .withMessage('DescripciÃ³n entre 5 y 2000 caracteres'),
    body('fechaDeseada').isDate().withMessage('Fecha invÃ¡lida'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invÃ¡lidos', errors.array());

      const consulta = await Telemedicina.create({
        cedulaUsuario: req.user.cedula,
        tipoConsulta:  req.body.tipoConsulta,
        descripcion:   req.body.descripcion,
        fechaDeseada:  req.body.fechaDeseada,
        estado:        'pendiente',
      });

      // â”€â”€ ðŸ”´ WEBSOCKETS: Aviso silencioso de Telemedicina â”€â”€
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
      }, 'Solicitud de consulta mÃ©dica recibida. Un especialista le contactarÃ¡ pronto.');
    } catch (err) { next(err); }
  }
);

// GET /api/telemedicina/mis-consultas â€” miembro ve sus consultas
telemedicinaRouter.get('/mis-consultas', protect, async (req, res, next) => {
  try {
    const consultas = await Telemedicina.findAll({
      where:  { cedulaUsuario: req.user.cedula },
      order:  [['created_at', 'DESC']],
    });
    return R.ok(res, { consultas, total: consultas.length });
  } catch (err) { next(err); }
});

// GET /api/telemedicina/admin â€” panel admin ve todas
telemedicinaRouter.get('/admin',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.VER_TELEMEDICINA),
  async (req, res, next) => {
  try {
    const { estado } = req.query;
    const where = estado ? { estado } : {};

    const consultas = await Telemedicina.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: 200,
    });

    const enriched = await Promise.all(consultas.map(async (c) => {
      const miembro = await findMemberByCedula(c.cedulaUsuario);
      return {
        ...c.toJSON(),
        cedula:   format(c.cedulaUsuario),
        nombre:   miembro ? `${miembro.nombre} ${miembro.apellido}` : c.cedulaUsuario,
        telefono: miembro?.telefono || null,
      };
    }));

    return R.ok(res, { consultas: enriched, total: enriched.length });
  } catch (err) { next(err); }
});

// PUT /api/telemedicina/:id â€” admin confirma/asigna mÃ©dico
telemedicinaRouter.put('/:id',
  protectAdmin,
  checkPasswordChange,
  requirePermiso(PERMISOS.GESTIONAR_TELEMEDICINA),
  [body('estado').isIn(['pendiente','confirmada','completada','cancelada']).withMessage('Estado invÃ¡lido')],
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
