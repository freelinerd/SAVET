const jwt     = require('jsonwebtoken');
const AppAuth = require('../models/AppAuth');
const { findMemberByCedula } = require('./member.service');
const { strip, format, isValid } = require('../utils/cedula');

const MAX_FAILED_PIN_ATTEMPTS = 5;
const PIN_LOCK_MINUTES = 15;

const generateToken = (auth) => jwt.sign(
  { id: auth.id, cedula: auth.cedula, rol: auth.rol },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '3650d' }
);

const firstValue = (...values) =>
  values.find(v => v !== undefined && v !== null && v !== '') || null;

const maskAccount = (value) => {
  if (!value) return null;
  const raw = String(value).replace(/\s/g, '');
  if (raw.length <= 4) return raw;
  return `Terminada en ${raw.slice(-4)}`;
};

const resetFailedAttempts = async (auth) => {
  if (!auth.intentosFallidos && !auth.bloqueadoHasta) return;
  auth.intentosFallidos = 0;
  auth.bloqueadoHasta = null;
  await auth.save();
};

const registerFailedAttempt = async (auth) => {
  const attempts = (auth.intentosFallidos || 0) + 1;
  auth.intentosFallidos = attempts;
  if (attempts >= MAX_FAILED_PIN_ATTEMPTS) {
    auth.bloqueadoHasta = new Date(Date.now() + PIN_LOCK_MINUTES * 60 * 1000);
  }
  await auth.save();
};

/**
 * Login:
 * 1. Normaliza la cedula.
 * 2. Busca credenciales en App_Auth.
 * 3. Verifica PIN.
 * 4. Lee datos oficiales de la Hermandad si existen.
 * 5. Completa el perfil con datos locales de App_Auth cuando haga falta.
 */
const login = async (cedulaInput, pin) => {
  const cedulaStripped = strip(cedulaInput);

  if (!isValid(cedulaStripped)) {
    throw { statusCode: 400, message: 'Formato de cedula invalido' };
  }

  const auth = await AppAuth.findOne({
    where: { cedula: cedulaStripped },
  }) || await AppAuth.findOne({
    where: { cedula: format(cedulaStripped) },
  });

  if (!auth)        throw { statusCode: 401, message: 'Cedula o PIN incorrecto' };
  if (!auth.activo) throw { statusCode: 401, message: 'Cuenta desactivada. Contacte la oficina.' };
  if (auth.bloqueadoHasta && new Date(auth.bloqueadoHasta) > new Date()) {
    throw { statusCode: 429, message: 'Demasiados intentos fallidos. Espere 15 minutos e intente de nuevo.' };
  }

  const pinValido = await auth.checkPin(pin);
  if (!pinValido) {
    await registerFailedAttempt(auth);
    throw { statusCode: 401, message: 'Cedula o PIN incorrecto' };
  }

  const miembro = await findMemberByCedula(cedulaStripped);

  await resetFailedAttempts(auth);
  auth.ultimoAcceso = new Date();
  await auth.save();

  return {
    token: generateToken(auth),
    user:  buildUserProfile(auth, miembro),
  };
};

const getMe = async (cedulaFromToken) => {
  const auth = await AppAuth.findOne({ where: { cedula: cedulaFromToken } });
  if (!auth) throw { statusCode: 404, message: 'Usuario no encontrado' };

  const miembro = await findMemberByCedula(cedulaFromToken);
  return buildUserProfile(auth, miembro);
};

const renewSession = async (cedulaFromToken) => {
  const auth = await AppAuth.findOne({ where: { cedula: cedulaFromToken } });
  if (!auth) throw { statusCode: 404, message: 'Usuario no encontrado' };
  if (!auth.activo) throw { statusCode: 401, message: 'Cuenta desactivada. Contacte la oficina.' };

  const miembro = await findMemberByCedula(cedulaFromToken);
  auth.ultimoAcceso = new Date();
  await auth.save();

  return {
    token: generateToken(auth),
    user: buildUserProfile(auth, miembro),
  };
};

const cambiarPin = async (cedulaFromToken, pinActual, nuevoPin) => {
  if (!/^\d{4}$/.test(String(nuevoPin || ''))) {
    throw { statusCode: 400, message: 'El nuevo PIN debe tener exactamente 4 numeros' };
  }
  if (String(pinActual) === String(nuevoPin)) {
    throw { statusCode: 400, message: 'El nuevo PIN debe ser diferente al PIN temporal' };
  }

  const auth = await AppAuth.findOne({ where: { cedula: cedulaFromToken } });
  if (!auth) throw { statusCode: 404, message: 'Usuario no encontrado' };

  const pinValido = await auth.checkPin(pinActual);
  if (!pinValido) throw { statusCode: 401, message: 'El PIN temporal no es correcto' };

  auth.pinHash = nuevoPin;
  auth.debeCambiarPin = false;
  auth.intentosFallidos = 0;
  auth.bloqueadoHasta = null;
  await auth.save();

  const miembro = await findMemberByCedula(cedulaFromToken);
  return buildUserProfile(auth, miembro);
};

const buildUserProfile = (auth, miembro) => ({
  id:               auth.id,
  cedula:           format(auth.cedula),
  rol:              auth.rol,
  activo:           auth.activo,
  ultimoAcceso:     auth.ultimoAcceso,
  nombre:           firstValue(miembro?.nombre, auth.nombre, 'Miembro'),
  apellido:         firstValue(miembro?.apellido, auth.apellido, ''),
  noAfiliado:       firstValue(miembro?.noAfiliado, auth.noAfiliado),
  telefono:         firstValue(auth.telefono, miembro?.telefono),
  telefono2:        firstValue(auth.telefono2, miembro?.telefono2),
  email:            firstValue(auth.email, miembro?.email),
  direccion:        miembro?.direccion || null,
  fechaNacimiento:  firstValue(miembro?.fechaNacimiento, auth.fechaNacimiento),
  fechaIngreso:     firstValue(miembro?.fechaIngreso, auth.fechaIngreso),
  rango:            firstValue(miembro?.rango, auth.rango),
  institucionOrigen:firstValue(miembro?.institucionOrigen, miembro?.institucion, auth.institucionOrigen),
  pensionNumero:    firstValue(miembro?.pensionNumero, auth.pensionNumero),
  codigoPension:    firstValue(miembro?.codigoPension, auth.codigoPension),
  cuentaTransferencia: maskAccount(miembro?.cuentaTransferencia),
  enRegistroHermandad: miembro !== null,
  origenRegistro:   miembro ? 'hermandad' : (auth.origenRegistro || 'manual'),
  debeCambiarPin:   Boolean(auth.debeCambiarPin),
});

module.exports = { login, getMe, renewSession, cambiarPin };
