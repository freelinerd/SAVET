const jwt       = require('jsonwebtoken');
const AdminUser = require('../models/AdminUser');

/**
 * Genera un JWT marcado como 'admin_panel'.
 * Este token es DIFERENTE al de los miembros — tiene un claim extra
 * que el middleware verifica para que nunca funcione en la app móvil.
 */
const generateAdminToken = (admin) => jwt.sign(
  {
    id:        admin.id,
    codigoHVP: admin.codigoHVP,
    rol:       admin.rol,
    tipo:      'admin_panel',     // ← claim exclusivo del panel admin
  },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '8h' } // sesión más corta para admins
);

/**
 * Login del panel administrativo.
 * Acepta código HVP (ej: HVP-001) y contraseña.
 */
const loginAdmin = async (codigoHVP, password) => {
  const codigo = codigoHVP?.toUpperCase().trim();

  if (!codigo?.startsWith('HVP-')) {
    throw { statusCode: 401, message: 'Código HVP inválido' };
  }

  const admin = await AdminUser.findOne({ where: { codigoHVP: codigo } });
  if (!admin)        throw { statusCode: 401, message: 'Código o contraseña incorrectos' };
  if (!admin.activo) throw { statusCode: 401, message: 'Cuenta desactivada. Contacte al administrador.' };

  const passValida = await admin.checkPassword(password);
  if (!passValida)  throw { statusCode: 401, message: 'Código o contraseña incorrectos' };

  admin.ultimoAcceso = new Date();
  await admin.save();

  return {
    token: generateAdminToken(admin),
    admin: admin.toPublic(),
  };
};

/**
 * Obtiene el perfil del admin autenticado.
 */
const getAdminMe = async (id) => {
  const admin = await AdminUser.findByPk(id);
  if (!admin) throw { statusCode: 404, message: 'Admin no encontrado' };
  return admin.toPublic();
};

module.exports = { loginAdmin, getAdminMe };
