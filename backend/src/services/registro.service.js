const bcrypt             = require('bcryptjs');
const { Op }             = require('sequelize');
const { choiceCondition, readChoices } = require('../utils/queryChoices');
const { sequelize }      = require('../config/database');
const RegistroSolicitud  = require('../models/RegistroSolicitud');
const AppAuth            = require('../models/AppAuth');
const AppVerificationCode = require('../models/AppVerificationCode');
const { findMemberByCedula } = require('./member.service');
const { strip, format }  = require('../utils/cedula');
const {
  REGISTRATION_ASSISTANCE_MESSAGE,
  isSmsVerificationEnabled,
  normalizePhone,
  maskPhone,
  sendVerificationSms,
} = require('./sms.service');

const CODE_TTL_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_CODE_ATTEMPTS = 5;

const buildRegistroPerfil = (cedulaStripped, miembro, rechazada = null) => {
  const telefonoNormalizado = normalizePhone(miembro.telefono);
  return {
    cedula:      format(cedulaStripped),
    nombre:      miembro.nombre,
    apellido:    miembro.apellido,
    rango:       miembro.rango       || null,
    institucion: miembro.institucion || null,
    noAfiliado:  miembro.noAfiliado  || null,
    telefonoDisponible: telefonoNormalizado !== null,
    telefonoMascara: telefonoNormalizado ? maskPhone(telefonoNormalizado) : null,
    fueRechazado: rechazada !== null,
    motivoRechazo: rechazada?.motivoRechazo || null,
  };
};

const generateVerificationCode = () =>
  String(Math.floor(100000 + Math.random() * 900000));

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

  return buildRegistroPerfil(cedulaStripped, miembro, rechazada);
};

/**
 * Envia un codigo SMS al telefono registrado en la Hermandad.
 * No crea acceso todavia: solo verifica posesion del telefono.
 */
const solicitarCodigo = async (cedula, ipSolicitud) => {
  if (!isSmsVerificationEnabled()) {
    throw { statusCode: 410, message: REGISTRATION_ASSISTANCE_MESSAGE };
  }

  const cedulaStripped = strip(cedula);
  const miembro = await findMemberByCedula(cedulaStripped);
  if (!miembro) throw { statusCode: 404, message: 'Cedula no encontrada en la Hermandad.' };

  const yaExiste = await AppAuth.findOne({ where: { cedula: cedulaStripped } });
  if (yaExiste) {
    throw {
      statusCode: 409,
      message: 'Esta cedula ya tiene acceso a la aplicacion. Si olvido su PIN, contacte la oficina.',
    };
  }

  const telefono = normalizePhone(miembro.telefono);
  if (!telefono) {
    throw {
      statusCode: 409,
      message: 'No encontramos un telefono valido en su registro. Llame o visite la Hermandad para actualizarlo.',
    };
  }

  const recentCode = await AppVerificationCode.findOne({
    where: {
      cedula: cedulaStripped,
      usadoEn: null,
      created_at: { [Op.gt]: new Date(Date.now() - RESEND_COOLDOWN_SECONDS * 1000) },
    },
    order: [['created_at', 'DESC']],
  });

  if (recentCode) {
    throw {
      statusCode: 429,
      message: 'Ya enviamos un codigo hace poco. Espere un minuto antes de pedir otro.',
    };
  }

  await AppVerificationCode.update(
    { usadoEn: new Date() },
    { where: { cedula: cedulaStripped, usadoEn: null } }
  );

  const code = generateVerificationCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);
  const verification = await AppVerificationCode.create({
    cedula: cedulaStripped,
    telefono,
    codigoHash: code,
    expiraEn: expiresAt,
    ipSolicitud: ipSolicitud || null,
  });

  try {
    await sendVerificationSms({
      to: telefono,
      code,
      nombre: `${miembro.nombre || ''} ${miembro.apellido || ''}`.trim(),
    });
  } catch (err) {
    await verification.update({ usadoEn: new Date() });
    throw {
      statusCode: 502,
      message: 'No pudimos enviar el codigo por SMS. Intente de nuevo o contacte la oficina.',
    };
  }

  const response = {
    cedula: format(cedulaStripped),
    telefonoMascara: maskPhone(telefono),
    expiraEn: expiresAt,
    minutosValidez: CODE_TTL_MINUTES,
    mensaje: `Enviamos un codigo al telefono terminado en ${telefono.slice(-4)}.`,
  };

  if (process.env.DEV_MODE === 'true' && process.env.NODE_ENV !== 'production') {
    response.codigoPrueba = code;
  }

  return response;
};

/**
 * Confirma el codigo SMS y crea el acceso movil inmediatamente.
 */
const confirmarCodigoYCrearCuenta = async (cedula, codigo, pin, ipSolicitud) => {
  if (!isSmsVerificationEnabled()) {
    throw { statusCode: 410, message: REGISTRATION_ASSISTANCE_MESSAGE };
  }

  const cedulaStripped = strip(cedula);

  const verification = await AppVerificationCode.findOne({
    where: {
      cedula: cedulaStripped,
      usadoEn: null,
      expiraEn: { [Op.gt]: new Date() },
    },
    order: [['created_at', 'DESC']],
  });

  if (!verification) {
    throw {
      statusCode: 400,
      message: 'El codigo vencio o no existe. Solicite uno nuevo.',
    };
  }

  if (verification.intentos >= MAX_CODE_ATTEMPTS) {
    await verification.update({ usadoEn: new Date() });
    throw {
      statusCode: 429,
      message: 'Se agotaron los intentos. Solicite un codigo nuevo.',
    };
  }

  const codigoValido = await verification.checkCode(codigo);
  if (!codigoValido) {
    verification.intentos += 1;
    await verification.save();
    throw {
      statusCode: 400,
      message: 'El codigo no coincide. Revise el SMS e intente de nuevo.',
    };
  }

  const miembro = await findMemberByCedula(cedulaStripped);
  if (!miembro) throw { statusCode: 404, message: 'Cedula no encontrada en la Hermandad.' };

  const yaExiste = await AppAuth.findOne({ where: { cedula: cedulaStripped } });
  if (yaExiste) {
    await verification.update({ usadoEn: new Date() });
    throw {
      statusCode: 409,
      message: 'Esta cedula ya tiene acceso a la aplicacion.',
    };
  }

  await sequelize.transaction(async (transaction) => {
    await AppAuth.create({
      cedula: cedulaStripped,
      pinHash: pin,
      rol: 'member',
      activo: true,
    }, { transaction });

    await verification.update({
      usadoEn: new Date(),
      ipSolicitud: ipSolicitud || verification.ipSolicitud,
    }, { transaction });
  });

  return {
    cedula: format(cedulaStripped),
    nombre: miembro.nombre,
    mensaje: 'Cuenta creada. Ya puede iniciar sesion con su cedula y PIN.',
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
  const states = readChoices(estado);
  const condition = states.includes('todas') ? undefined : choiceCondition(states);
  const where = condition === undefined ? {} : { estado: condition };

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
  solicitarCodigo,
  confirmarCodigoYCrearCuenta,
  crearSolicitud,
  aprobarSolicitud,
  rechazarSolicitud,
  listarSolicitudes,
  estadoSolicitud,
};
