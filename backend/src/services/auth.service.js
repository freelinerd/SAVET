const jwt     = require('jsonwebtoken');
const AppAuth = require('../models/AppAuth');
const { findMemberByCedula } = require('./member.service');
const { strip, format, isValid } = require('../utils/cedula');

const generateToken = (auth) => jwt.sign(
  { id: auth.id, cedula: auth.cedula, rol: auth.rol },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

const firstValue = (...values) =>
  values.find(v => v !== undefined && v !== null && v !== '') || null;

const maskAccount = (value) => {
  if (!value) return null;
  const raw = String(value).replace(/\s/g, '');
  if (raw.length <= 4) return raw;
  return `Terminada en ${raw.slice(-4)}`;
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

  const pinValido = await auth.checkPin(pin);
  if (!pinValido) throw { statusCode: 401, message: 'Cedula o PIN incorrecto' };

  const miembro = await findMemberByCedula(cedulaStripped);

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

const buildUserProfile = (auth, miembro) => ({
  id:               auth.id,
  cedula:           format(auth.cedula),
  rol:              auth.rol,
  activo:           auth.activo,
  ultimoAcceso:     auth.ultimoAcceso,
  nombre:           firstValue(miembro?.nombre, auth.nombre, 'Miembro'),
  apellido:         firstValue(miembro?.apellido, auth.apellido, ''),
  noAfiliado:       firstValue(miembro?.noAfiliado, auth.noAfiliado),
  telefono:         firstValue(miembro?.telefono, auth.telefono),
  telefono2:        firstValue(miembro?.telefono2, auth.telefono2),
  email:            firstValue(miembro?.email, auth.email),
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
});

module.exports = { login, getMe };
