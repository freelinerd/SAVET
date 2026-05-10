const jwt     = require('jsonwebtoken');
const AppAuth = require('../models/AppAuth');
const { findMemberByCedula } = require('./member.service');
const { strip, format, isValid } = require('../utils/cedula');

const generateToken = (auth) => jwt.sign(
  { id: auth.id, cedula: auth.cedula, rol: auth.rol },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

/**
 * Login:
 * 1. Normaliza la cédula (acepta con o sin guiones)
 * 2. Busca en App_Auth
 * 3. Verifica PIN
 * 4. Lee datos del miembro desde Cooperativa.Socio + Pensionado.SocioPensionado
 * 5. Devuelve token + perfil completo
 */
const login = async (cedulaInput, pin) => {
  // Normalizar — guardamos sin guiones igual que la DB de ellos
  const cedulaStripped = strip(cedulaInput);

  if (!isValid(cedulaStripped)) {
    throw { statusCode: 400, message: 'Formato de cédula inválido' };
  }

  // Buscar en App_Auth con ambos formatos por si acaso
  const auth = await AppAuth.findOne({
    where: { cedula: cedulaStripped },
  }) || await AppAuth.findOne({
    where: { cedula: format(cedulaStripped) },
  });

  if (!auth)        throw { statusCode: 401, message: 'Cédula o PIN incorrecto' };
  if (!auth.activo) throw { statusCode: 401, message: 'Cuenta desactivada. Contacte la oficina.' };

  const pinValido = await auth.checkPin(pin);
  if (!pinValido)   throw { statusCode: 401, message: 'Cédula o PIN incorrecto' };

  // Leer datos del miembro desde la DB de la Hermandad
  const miembro = await findMemberByCedula(cedulaStripped);

  // Actualizar último acceso
  auth.ultimoAcceso = new Date();
  await auth.save();

  const token = generateToken(auth);

  return {
    token,
    user: buildUserProfile(auth, miembro),
  };
};

/**
 * Perfil del usuario autenticado — combina App_Auth + datos de la Hermandad.
 */
const getMe = async (cedulaFromToken) => {
  const auth = await AppAuth.findOne({ where: { cedula: cedulaFromToken } });
  if (!auth) throw { statusCode: 404, message: 'Usuario no encontrado' };

  const miembro = await findMemberByCedula(cedulaFromToken);
  return buildUserProfile(auth, miembro);
};

/**
 * Construye el objeto de perfil que se envía al cliente.
 * Combina datos de App_Auth (nuestros) con datos de Socio (de ellos).
 */
const buildUserProfile = (auth, miembro) => ({
  id:               auth.id,
  cedula:           format(auth.cedula),    // siempre con guiones hacia el cliente
  rol:              auth.rol,
  activo:           auth.activo,
  ultimoAcceso:     auth.ultimoAcceso,
  // Datos del miembro desde la Hermandad
  nombre:           miembro?.nombre        || 'Miembro',
  apellido:         miembro?.apellido      || '',
  noAfiliado:       miembro?.noAfiliado    || null,
  telefono:         miembro?.telefono      || null,
  email:            miembro?.email         || null,
  direccion:        miembro?.direccion     || null,
  fechaNacimiento:  miembro?.fechaNacimiento || null,
  // Datos de pensión
  pensionNumero:    miembro?.pensionNumero || null,
  codigoPension:    miembro?.codigoPension || null,
  cuentaTransferencia: miembro?.cuentaTransferencia || null,
  // Bandera para saber si el miembro existe en la DB de ellos
  enRegistroHermandad: miembro !== null,
});

module.exports = { login, getMe };