const express    = require('express');
const { body, validationResult } = require('express-validator');
const Emergencia   = require('../models/Emergencia');
const Telemedicina = require('../models/Telemedicina');
const { protect }      = require('../middleware/auth.middleware');
const { protectAdmin } = require('../middleware/admin.middleware');
const { findMemberByCedula } = require('../services/member.service');
const R = require('../utils/response');
const { format } = require('../utils/cedula');

// ================================================================
// EMERGENCIAS — /api/emergencias
// ================================================================
const emergenciasRouter = express.Router();

// POST /api/emergencias — miembro activa el botón SOS
emergenciasRouter.post('/', protect,
  [
    body('latitud').isFloat().withMessage('Latitud inválida'),
    body('longitud').isFloat().withMessage('Longitud inválida'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const { latitud, longitud } = req.body;
      const urlMapa = `https://www.google.com/maps?q=${latitud},${longitud}`;

      const alerta = await Emergencia.create({
        cedulaUsuario: req.user.cedula,
        latitud,
        longitud,
        urlMapa,
        estado: 'activa',
      });

      // Log en consola para el equipo logístico (en producción → notificación push/SMS)
      console.log(`\n🚨 ALERTA SOS — ${new Date().toLocaleString('es-DO')}`);
      console.log(`   Miembro : ${req.user.cedula}`);
      console.log(`   Ubicación: ${urlMapa}\n`);

      return R.created(res, {
        id:      alerta.id,
        urlMapa: alerta.urlMapa,
        estado:  alerta.estado,
      }, 'Alerta de emergencia enviada. El equipo fue notificado.');
    } catch (err) { next(err); }
  }
);

// GET /api/emergencias — panel admin ve todas las alertas
emergenciasRouter.get('/', protectAdmin, async (req, res, next) => {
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

// PUT /api/emergencias/:id/resolver — admin registra la resolución
emergenciasRouter.put('/:id/resolver', protectAdmin,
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
        resueltaEn:       new Date(),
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
telemedicinaRouter.post('/', protect,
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

      return R.created(res, {
        id:     consulta.id,
        estado: consulta.estado,
      }, 'Solicitud de consulta médica recibida. Un especialista le contactará pronto.');
    } catch (err) { next(err); }
  }
);

// GET /api/telemedicina/mis-consultas — miembro ve sus consultas
telemedicinaRouter.get('/mis-consultas', protect, async (req, res, next) => {
  try {
    const consultas = await Telemedicina.findAll({
      where:  { cedulaUsuario: req.user.cedula },
      order:  [['created_at', 'DESC']],
    });
    return R.ok(res, { consultas, total: consultas.length });
  } catch (err) { next(err); }
});

// GET /api/telemedicina/admin — panel admin ve todas
telemedicinaRouter.get('/admin', protectAdmin, async (req, res, next) => {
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

// PUT /api/telemedicina/:id — admin confirma/asigna médico
telemedicinaRouter.put('/:id', protectAdmin,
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

      return R.ok(res, { consulta }, 'Consulta actualizada');
    } catch (err) { next(err); }
  }
);

module.exports = { emergenciasRouter, telemedicinaRouter };
