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
  nombre:           firstValue(auth.nombre, miembro?.nombre, 'Miembro'),
  apellido:         firstValue(auth.apellido, miembro?.apellido, ''),
  noAfiliado:       firstValue(miembro?.noAfiliado, auth.noAfiliado),
  telefono:         firstValue(auth.telefono, miembro?.telefono),
  telefono2:        firstValue(auth.telefono2, miembro?.telefono2),
  email:            firstValue(auth.email, miembro?.email),
  direccion:        miembro?.direccion || null,
  fechaNacimiento:  firstValue(auth.fechaNacimiento, miembro?.fechaNacimiento),
  fechaIngreso:     firstValue(auth.fechaIngreso, miembro?.fechaIngreso),
  rango:            firstValue(auth.rango, miembro?.rango),
  institucionOrigen:firstValue(auth.institucionOrigen, miembro?.institucionOrigen, miembro?.institucion),
  pensionNumero:    firstValue(auth.pensionNumero, miembro?.pensionNumero),
  codigoPension:    firstValue(auth.codigoPension, miembro?.codigoPension),
  cuentaTransferencia: miembro?.cuentaTransferencia || null,
  enRegistroHermandad: miembro !== null,
  origenRegistro:   miembro ? 'hermandad' : (auth.origenRegistro || 'manual'),
});

module.exports = { login, getMe };
