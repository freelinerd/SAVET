const bcrypt             = require('bcryptjs');
const RegistroSolicitud  = require('../models/RegistroSolicitud');
const AppAuth            = require('../models/AppAuth');
const { findMemberByCedula } = require('./member.service');
const { strip, format }  = require('../utils/cedula');

/**
 * Paso 1 — Validar cédula.
 * Consulta Cooperativa.Socio y devuelve el perfil si existe.
 * No crea nada — solo verifica.
 */
const validarCedula = async (cedula) => {
  const cedulaStripped = strip(cedula);

  // ¿Existe en la DB de la Hermandad?
  const miembro = await findMemberByCedula(cedulaStripped);
  if (!miembro) {
    throw {
      statusCode: 404,
      message:    'Esta cédula no está registrada como miembro de la Hermandad. ' +
                  'Para afiliarse, visite nuestras oficinas en Av. John F. Kennedy ' +
                  'esq. Leopoldo Navarro, o llame al (809) 682-8266.',
    };
  }

  // ¿Ya tiene acceso a la app?
  const yaTieneAcceso = await AppAuth.findOne({ where: { cedula: cedulaStripped } });
  if (yaTieneAcceso) {
    throw {
      statusCode: 409,
      message:    'Esta cédula ya tiene acceso a la aplicación. ' +
                  'Si olvidó su PIN, contacte la oficina al (809) 682-8266.',
    };
  }

  // ¿Ya tiene una solicitud pendiente?
  const solicitudExistente = await RegistroSolicitud.findOne({
    where: { cedula: cedulaStripped, estado: 'pendiente' },
  });
  if (solicitudExistente) {
    throw {
      statusCode: 409,
      message:    'Ya tiene una solicitud de registro pendiente. ' +
                  'Un representante la revisará en breve.',
    };
  }

  // ¿Fue rechazado antes?
  const rechazada = await RegistroSolicitud.findOne({
    where: { cedula: cedulaStripped, estado: 'rechazado' },
  });

  return {
    cedula:      format(cedulaStripped),
    nombre:      miembro.nombre,
    apellido:    miembro.apellido,
    rango:       miembro.rango       || null,
    institucion: miembro.institucion || null,
    noAfiliado:  miembro.noAfiliado  || null,
    fueRechazado: rechazada !== null,
    motivoRechazo: rechazada?.motivoRechazo || null,
  };
};

/**
 * Paso 2 — Crear solicitud de registro.
 * El miembro confirma sus datos y elige su PIN.
 * Queda en estado 'pendiente' hasta aprobación del admin.
 */
const crearSolicitud = async (cedula, pin, ipSolicitud) => {
  const cedulaStripped = strip(cedula);

  // Re-validar por seguridad
  const miembro = await findMemberByCedula(cedulaStripped);
  if (!miembro) throw { statusCode: 404, message: 'Cédula no encontrada' };

  const yaExiste = await AppAuth.findOne({ where: { cedula: cedulaStripped } });
  if (yaExiste) throw { statusCode: 409, message: 'Esta cédula ya tiene acceso' };

  // Borrar solicitud rechazada anterior si existe (permite reintentar)
  await RegistroSolicitud.destroy({
    where: { cedula: cedulaStripped, estado: 'rechazado' },
  });

  // Hash del PIN antes de guardar
  const pinHash = await bcrypt.hash(pin, 12);

  const solicitud = await RegistroSolicitud.create({
    cedula:              cedulaStripped,
    pinHash,
    estado:              'pendiente',
    nombreSnapshot:      miembro.nombre,
    apellidoSnapshot:    miembro.apellido,
    rangoSnapshot:       miembro.rango       || null,
    institucionSnapshot: miembro.institucion || null,
    ipSolicitud:         ipSolicitud || null,
  });

  return {
    id:      solicitud.id,
    cedula:  format(cedulaStripped),
    mensaje: 'Su solicitud fue enviada exitosamente. ' +
             'Un representante de la Hermandad la revisará en breve. ' +
             'Le notificaremos cuando sea aprobada.',
  };
};

/**
 * Aprobar solicitud — crea el acceso en App_Auth.
 * Solo admins del panel pueden hacer esto.
 */
const aprobarSolicitud = async (id, adminHVP) => {
  const solicitud = await RegistroSolicitud.findByPk(id);
  if (!solicitud)                  throw { statusCode: 404, message: 'Solicitud no encontrada' };
  if (solicitud.estado !== 'pendiente') throw { statusCode: 400, message: `La solicitud ya fue ${solicitud.estado}` };

  // Crear acceso en App_Auth con el PIN que el miembro eligió
  // El PIN ya está hasheado — lo copiamos directamente
  await AppAuth.create({
    cedula:   solicitud.cedula,
    pinHash:  solicitud.pinHash,  // ya hasheado desde crearSolicitud
    rol:      'member',
    activo:   true,
  });

  // Marcar como aprobada
  await solicitud.update({
    estado:      'aprobado',
    revisadaPor: adminHVP,
    revisadaEn:  new Date(),
  });

  return {
    cedula:  format(solicitud.cedula),
    nombre:  solicitud.nombreSnapshot,
    mensaje: 'Acceso otorgado exitosamente.',
  };
};

/**
 * Rechazar solicitud — guarda el motivo visible para el miembro.
 */
const rechazarSolicitud = async (id, adminHVP, motivo) => {
  const solicitud = await RegistroSolicitud.findByPk(id);
  if (!solicitud)                       throw { statusCode: 404, message: 'Solicitud no encontrada' };
  if (solicitud.estado !== 'pendiente') throw { statusCode: 400, message: `La solicitud ya fue ${solicitud.estado}` };

  await solicitud.update({
    estado:        'rechazado',
    motivoRechazo: motivo || 'No cumple con los requisitos de membresía.',
    revisadaPor:   adminHVP,
    revisadaEn:    new Date(),
  });

  return { mensaje: 'Solicitud rechazada.' };
};

/**
 * Listar solicitudes (para el panel admin).
 * Admins sin departamento o superadmins ven todas.
 */
const listarSolicitudes = async (estado = null) => {
  const where = {};
  if (estado) where.estado = estado;

  const solicitudes = await RegistroSolicitud.findAll({
    where,
    order: [['created_at', 'DESC']],
  });

  // Enriquecer con datos actuales de la Hermandad
  return Promise.all(solicitudes.map(async (s) => {
    const miembro = await findMemberByCedula(s.cedula);
    return {
      id:          s.id,
      cedula:      format(s.cedula),
      nombre:      miembro?.nombre      || s.nombreSnapshot,
      apellido:    miembro?.apellido    || s.apellidoSnapshot,
      rango:       miembro?.rango       || s.rangoSnapshot,
      institucion: miembro?.institucion || s.institucionSnapshot,
      noAfiliado:  miembro?.noAfiliado  || null,
      estado:      s.estado,
      revisadaPor: s.revisadaPor,
      motivoRechazo: s.motivoRechazo,
      creadaEn:    s.created_at,
      revisadaEn:  s.revisadaEn,
    };
  }));
};

/**
 * Estado de la solicitud de un miembro (para mostrar en la app).
 */
const estadoSolicitud = async (cedula) => {
  const cedulaStripped = strip(cedula);

  const solicitud = await RegistroSolicitud.findOne({
    where:  { cedula: cedulaStripped },
    order:  [['created_at', 'DESC']],
  });

  if (!solicitud) return { tieneSolicitud: false };

  return {
    tieneSolicitud: true,
    estado:         solicitud.estado,
    motivoRechazo:  solicitud.motivoRechazo,
    creadaEn:       solicitud.created_at,
  };
};

module.exports = {
  validarCedula,
  crearSolicitud,
  aprobarSolicitud,
  rechazarSolicitud,
  listarSolicitudes,
  estadoSolicitud,
};
