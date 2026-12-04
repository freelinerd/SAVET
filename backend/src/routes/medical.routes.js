const express = require('express');
const { Op } = require('sequelize');
const { body, validationResult } = require('express-validator');
const MedicalRecord = require('../models/MedicalRecord');
const MedicalEncounter = require('../models/MedicalEncounter');
const AppAuth = require('../models/AppAuth');
const memberService = require('../services/member.service');
const { protectAdmin, checkPasswordChange, requirePermiso } = require('../middleware/admin.middleware');
const { PERMISOS } = require('../utils/permisos');
const { strip, format, isValid } = require('../utils/cedula');
const { emitAreaUpdate } = require('../utils/realtime');
const { logAdminAction } = require('../utils/audit');
const R = require('../utils/response');
const { readChoices } = require('../utils/queryChoices');

const router = express.Router();

const recordFields = [
  'tipoSangre',
  'alergias',
  'condicionesCronicas',
  'medicamentosActuales',
  'antecedentes',
  'contactoEmergencia',
  'telefonoEmergencia',
  'observaciones',
];

const encounterFields = [
  'tipoAtencion',
  'telemedicinaId',
  'fechaConsulta',
  'motivoConsulta',
  'sintomas',
  'presionArterial',
  'temperatura',
  'peso',
  'estatura',
  'frecuenciaCardiaca',
  'saturacionOxigeno',
  'diagnostico',
  'tratamiento',
  'medicamentosIndicados',
  'recomendaciones',
  'referimiento',
  'fechaSeguimiento',
  'notas',
  'medicoNombre',
];

const cleanValue = (value) => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  return text === '' ? null : text;
};

const pickFields = (payload, fields) =>
  fields.reduce((result, field) => {
    if (Object.prototype.hasOwnProperty.call(payload || {}, field)) {
      result[field] = cleanValue(payload[field]);
    }
    return result;
  }, {});

const patientProfile = (member) => ({
  id: member.id,
  cedula: format(member.cedula),
  noAfiliado: member.noAfiliado || null,
  nombre: member.nombre || '',
  apellido: member.apellido || '',
  telefono: member.telefono || null,
  telefono2: member.telefono2 || null,
  email: member.email || null,
  fechaNacimiento: member.fechaNacimiento || null,
  direccion: member.direccion || null,
  rango: member.rango || null,
  institucionOrigen: member.institucionOrigen || member.institucion || null,
});

const medicalRecordResponse = (record) => {
  if (!record) return null;
  return {
    id: record.id,
    cedula: format(record.cedula),
    tipoSangre: record.tipoSangre || null,
    alergias: record.alergias || null,
    condicionesCronicas: record.condicionesCronicas || null,
    medicamentosActuales: record.medicamentosActuales || null,
    antecedentes: record.antecedentes || null,
    contactoEmergencia: record.contactoEmergencia || null,
    telefonoEmergencia: record.telefonoEmergencia || null,
    observaciones: record.observaciones || null,
    creadoPor: record.creadoPor || null,
    actualizadoPor: record.actualizadoPor || null,
    creadoEn: record.created_at,
    actualizadoEn: record.updated_at,
  };
};

const encounterResponse = (encounter) => ({
  id: encounter.id,
  expedienteId: encounter.expedienteId,
  cedula: format(encounter.cedula),
  tipoAtencion: encounter.tipoAtencion,
  telemedicinaId: encounter.telemedicinaId || null,
  fechaConsulta: encounter.fechaConsulta,
  motivoConsulta: encounter.motivoConsulta,
  sintomas: encounter.sintomas || null,
  presionArterial: encounter.presionArterial || null,
  temperatura: encounter.temperatura ?? null,
  peso: encounter.peso ?? null,
  estatura: encounter.estatura ?? null,
  frecuenciaCardiaca: encounter.frecuenciaCardiaca ?? null,
  saturacionOxigeno: encounter.saturacionOxigeno ?? null,
  diagnostico: encounter.diagnostico || null,
  tratamiento: encounter.tratamiento || null,
  medicamentosIndicados: encounter.medicamentosIndicados || null,
  recomendaciones: encounter.recomendaciones || null,
  referimiento: encounter.referimiento || null,
  fechaSeguimiento: encounter.fechaSeguimiento || null,
  notas: encounter.notas || null,
  medicoNombre: encounter.medicoNombre || null,
  registradoPor: encounter.registradoPor,
  creadoEn: encounter.created_at,
});

const recordValidation = [
  body('tipoSangre').optional({ nullable: true }).isLength({ max: 10 }),
  body('contactoEmergencia').optional({ nullable: true }).isLength({ max: 180 }),
  body('telefonoEmergencia').optional({ nullable: true }).isLength({ max: 50 }),
];

const encounterValidation = [
  body('tipoAtencion')
    .optional()
    .isIn(['presencial', 'telemedicina', 'seguimiento', 'emergencia'])
    .withMessage('Tipo de atencion invalido'),
  body('motivoConsulta')
    .trim()
    .isLength({ min: 3, max: 4000 })
    .withMessage('Motivo de consulta requerido'),
  body('medicoNombre')
    .trim()
    .isLength({ min: 3, max: 180 })
    .withMessage('Medico responsable requerido'),
  body('telemedicinaId').optional({ checkFalsy: true }).isInt({ min: 1 }),
  body('fechaConsulta').optional({ checkFalsy: true }).isISO8601(),
  body('temperatura').optional({ checkFalsy: true }).isFloat({ min: 25, max: 50 }),
  body('peso').optional({ checkFalsy: true }).isFloat({ min: 1, max: 500 }),
  body('estatura').optional({ checkFalsy: true }).isFloat({ min: 30, max: 260 }),
  body('frecuenciaCardiaca').optional({ checkFalsy: true }).isInt({ min: 20, max: 260 }),
  body('saturacionOxigeno').optional({ checkFalsy: true }).isFloat({ min: 0, max: 100 }),
  body('fechaSeguimiento').optional({ checkFalsy: true }).isISO8601(),
];

router.use(protectAdmin, checkPasswordChange);

router.get('/directory',
  requirePermiso(PERMISOS.VER_EXPEDIENTES_MEDICOS),
  async (req, res, next) => {
    try {
      const options = memberService.readDirectoryFilters(req.query, ['nombre', 'cedula', 'afiliado']);
      const states = readChoices(req.query.expediente);
      if (!options || states.some(value => value !== 'con' && value !== 'sin')) return R.badRequest(res, 'Filtro u orden no válido');
      const status = states.length === 1 ? states[0] : '';

      let page;
      let recordCedulas;
      if (status) {
        // These connections use separate users: match only identifiers, not clinical data.
        const [keys, records] = await Promise.all([
          memberService.listMemberKeys(options),
          MedicalRecord.findAll({ attributes: ['cedula'], raw: true }),
        ]);
        recordCedulas = new Set(records.map(record => strip(record.cedula)));
        const matching = keys.filter(member => recordCedulas.has(strip(member.cedula)) === (status === 'con'));
        const memberIds = matching.slice(options.offset, options.offset + options.limit).map(member => member.id);
        const { members } = await memberService.listMembers({ memberIds, sort: options.sort, limit: options.limit });
        page = { members, limit: options.limit, offset: options.offset, hasMore: matching.length > options.offset + options.limit };
      } else {
        page = await memberService.listMembers(options);
        const cedulas = page.members.map(member => strip(member.cedula)).filter(Boolean);
        const records = cedulas.length
          ? await MedicalRecord.findAll({ attributes: ['cedula'], where: { cedula: { [Op.in]: cedulas } }, raw: true })
          : [];
        recordCedulas = new Set(records.map(record => strip(record.cedula)));
      }

      return R.ok(res, {
        ...page,
        members: page.members.map(member => ({
          id: member.id,
          cedula: format(member.cedula),
          nombre: member.nombre,
          apellido: member.apellido,
          noAfiliado: member.noAfiliado,
          tieneExpediente: recordCedulas.has(strip(member.cedula)),
        })),
      });
    } catch (err) { next(err); }
  }
);

router.get('/search',
  requirePermiso(PERMISOS.VER_EXPEDIENTES_MEDICOS),
  async (req, res, next) => {
    try {
      const q = String(req.query.q || '').trim();
      if (q.length < 3) return R.badRequest(res, 'Escriba al menos 3 caracteres');

      const members = await memberService.searchMembers(q);
      const cedulas = members.map(member => strip(member.cedula));
      const [records, auths] = await Promise.all([
        cedulas.length ? MedicalRecord.findAll({ where: { cedula: { [Op.in]: cedulas } } }) : [],
        cedulas.length ? AppAuth.findAll({ where: { cedula: { [Op.in]: cedulas } } }) : [],
      ]);
      const recordByCedula = new Map(records.map(record => [strip(record.cedula), record]));
      const authByCedula = new Map(auths.map(auth => [strip(auth.cedula), auth]));

      return R.ok(res, {
        members: members.map(member => {
          const cedula = strip(member.cedula);
          const auth = authByCedula.get(cedula);
          return {
            ...patientProfile(member),
            tieneExpediente: recordByCedula.has(cedula),
            tieneCuentaDigital: Boolean(auth),
            cuentaActiva: auth?.activo ?? null,
          };
        }),
        total: members.length,
      });
    } catch (err) { next(err); }
  }
);

router.get('/records/:cedula',
  requirePermiso(PERMISOS.VER_EXPEDIENTES_MEDICOS),
  async (req, res, next) => {
    try {
      if (!isValid(req.params.cedula)) return R.badRequest(res, 'Formato de cedula invalido');
      const cedula = strip(req.params.cedula);
      const member = await memberService.findMemberByCedula(cedula);
      if (!member) return R.notFound(res, 'Miembro no encontrado en la Hermandad');

      const [record, auth] = await Promise.all([
        MedicalRecord.findOne({ where: { cedula } }),
        AppAuth.findOne({ where: { cedula } }),
      ]);
      const consultas = record
        ? await MedicalEncounter.findAll({
          where: { expedienteId: record.id },
          order: [['fechaConsulta', 'DESC'], ['created_at', 'DESC']],
        })
        : [];

      await logAdminAction(req, {
        accion: 'expediente_medico.consultar',
        entidad: 'MedicalRecord',
        entidadId: record?.id || cedula,
        descripcion: `Consulto expediente medico ${format(cedula)}`,
        metadata: { cedula: format(cedula), tieneExpediente: Boolean(record) },
      });

      return R.ok(res, {
        paciente: patientProfile(member),
        tieneCuentaDigital: Boolean(auth),
        cuentaActiva: auth?.activo ?? null,
        expediente: medicalRecordResponse(record),
        consultas: consultas.map(encounterResponse),
      });
    } catch (err) { next(err); }
  }
);

router.post('/records/:cedula',
  requirePermiso(PERMISOS.EDITAR_EXPEDIENTES_MEDICOS),
  recordValidation,
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invalidos', errors.array());
      if (!isValid(req.params.cedula)) return R.badRequest(res, 'Formato de cedula invalido');

      const cedula = strip(req.params.cedula);
      const member = await memberService.findMemberByCedula(cedula);
      if (!member) return R.notFound(res, 'Miembro no encontrado en la Hermandad');

      const [record, created] = await MedicalRecord.findOrCreate({
        where: { cedula },
        defaults: {
          cedula,
          ...pickFields(req.body, recordFields),
          creadoPor: req.admin.codigoHVP,
          actualizadoPor: req.admin.codigoHVP,
        },
      });
      if (!created) return R.badRequest(res, 'El expediente medico ya existe');

      emitAreaUpdate(req, 'expedientes_medicos', 'expediente_medico_creado', {
        cedula: format(cedula),
        expedienteId: record.id,
      });
      await logAdminAction(req, {
        accion: 'expediente_medico.crear',
        entidad: 'MedicalRecord',
        entidadId: record.id,
        descripcion: `Creo expediente medico ${format(cedula)}`,
        metadata: { cedula: format(cedula) },
      });
      return R.created(res, { expediente: medicalRecordResponse(record) }, 'Expediente medico creado');
    } catch (err) { next(err); }
  }
);

router.put('/records/:cedula',
  requirePermiso(PERMISOS.EDITAR_EXPEDIENTES_MEDICOS),
  recordValidation,
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invalidos', errors.array());
      if (!isValid(req.params.cedula)) return R.badRequest(res, 'Formato de cedula invalido');

      const cedula = strip(req.params.cedula);
      const record = await MedicalRecord.findOne({ where: { cedula } });
      if (!record) return R.notFound(res, 'Expediente medico no encontrado');

      await record.update({
        ...pickFields(req.body, recordFields),
        actualizadoPor: req.admin.codigoHVP,
      });
      emitAreaUpdate(req, 'expedientes_medicos', 'expediente_medico_actualizado', {
        cedula: format(cedula),
        expedienteId: record.id,
      });
      await logAdminAction(req, {
        accion: 'expediente_medico.actualizar',
        entidad: 'MedicalRecord',
        entidadId: record.id,
        descripcion: `Actualizo expediente medico ${format(cedula)}`,
        metadata: { cedula: format(cedula) },
      });
      return R.ok(res, { expediente: medicalRecordResponse(record) }, 'Expediente medico actualizado');
    } catch (err) { next(err); }
  }
);

router.post('/records/:cedula/consultations',
  requirePermiso(PERMISOS.REGISTRAR_CONSULTAS_MEDICAS),
  encounterValidation,
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invalidos', errors.array());
      if (!isValid(req.params.cedula)) return R.badRequest(res, 'Formato de cedula invalido');

      const cedula = strip(req.params.cedula);
      const member = await memberService.findMemberByCedula(cedula);
      if (!member) return R.notFound(res, 'Miembro no encontrado en la Hermandad');

      const [record] = await MedicalRecord.findOrCreate({
        where: { cedula },
        defaults: {
          cedula,
          creadoPor: req.admin.codigoHVP,
          actualizadoPor: req.admin.codigoHVP,
        },
      });
      const encounterPayload = pickFields(req.body, encounterFields);
      if (!encounterPayload.fechaConsulta) delete encounterPayload.fechaConsulta;
      const encounter = await MedicalEncounter.create({
        ...encounterPayload,
        expedienteId: record.id,
        cedula,
        tipoAtencion: req.body.tipoAtencion || 'presencial',
        motivoConsulta: req.body.motivoConsulta,
        registradoPor: req.admin.codigoHVP,
      });

      emitAreaUpdate(req, 'expedientes_medicos', 'consulta_medica_registrada', {
        cedula: format(cedula),
        expedienteId: record.id,
        consultaId: encounter.id,
      }, {
        tipo: 'info',
        titulo: 'Consulta medica registrada',
        mensaje: `Nueva consulta clinica para ${member.nombre || format(cedula)}`,
      });
      await logAdminAction(req, {
        accion: 'consulta_medica.registrar',
        entidad: 'MedicalEncounter',
        entidadId: encounter.id,
        descripcion: `Registro consulta medica ${format(cedula)}`,
        metadata: {
          cedula: format(cedula),
          tipoAtencion: encounter.tipoAtencion,
          expedienteId: record.id,
        },
      });
      return R.created(res, {
        expediente: medicalRecordResponse(record),
        consulta: encounterResponse(encounter),
      }, 'Consulta medica registrada');
    } catch (err) { next(err); }
  }
);

module.exports = router;
