const jwt       = require('jsonwebtoken');
const AdminUser = require('../models/AdminUser');
const { unauthorized, forbidden } = require('../utils/response');

/**
 * Middleware exclusivo para rutas del panel admin.
 *
 * Verifica que el token:
 * 1. Sea válido
 * 2. Tenga el claim tipo = 'admin_panel'
 * 3. No sea un token de miembro (que tiene claim cedula, no codigoHVP)
 *
 * Esto hace imposible que un miembro use su token de la app móvil
 * para acceder a las rutas del panel admin.
 */
const protectAdmin = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return unauthorized(res, 'Token de acceso requerido');
    }

    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verificar que sea un token del panel admin — no de la app móvil
    if (decoded.tipo !== 'admin_panel') {
      return forbidden(res,
        'Acceso denegado. Use sus credenciales del panel administrativo (HVP-XXX).');
    }

    const admin = await AdminUser.findByPk(decoded.id);
    if (!admin)        return unauthorized(res, 'Administrador no encontrado');
    if (!admin.activo) return unauthorized(res, 'Cuenta desactivada');

    req.admin = admin.toPublic();
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') return unauthorized(res, 'Token inválido');
    if (err.name === 'TokenExpiredError') return unauthorized(res, 'Sesión expirada');
    next(err);
  }
};

/**
 * Verifica que el admin tenga el rol requerido.
 * Uso: requireAdminRole('superadmin')
 */
const requireAdminRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.admin?.rol)) {
    return forbidden(res, `Requiere rol: ${roles.join(' o ')}`);
  }
  next();
};

module.exports = { protectAdmin, requireAdminRole };
