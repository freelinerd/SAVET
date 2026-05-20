const jwt       = require('jsonwebtoken');
const AdminUser = require('../models/AdminUser');
const { unauthorized, forbidden } = require('../utils/response');

const protectAdmin = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return unauthorized(res, 'Token requerido');

    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.tipo !== 'admin_panel') {
      return forbidden(res, 'Use sus credenciales del panel administrativo (HVP-XXX)');
    }

    const admin = await AdminUser.findByPk(decoded.id);
    if (!admin)        return unauthorized(res, 'Administrador no encontrado');
    if (!admin.activo) return unauthorized(res, 'Cuenta desactivada');

    req.admin     = admin;          // objeto completo con métodos
    req.adminData = admin.toPublic(); // datos públicos
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') return unauthorized(res, 'Token inválido');
    if (err.name === 'TokenExpiredError') return unauthorized(res, 'Sesión expirada');
    next(err);
  }
};

/**
 * Verifica rol tradicional (superadmin, etc.)
 */
const requireAdminRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.admin?.rol)) {
    return forbidden(res, `Requiere rol: ${roles.join(' o ')}`);
  }
  next();
};

/**
 * Verifica permiso granular.
 * Uso: requirePermiso('gestionar_solicitudes')
 */
const requirePermiso = (permiso) => (req, res, next) => {
  if (!req.admin?.tienePermiso(permiso)) {
    return forbidden(res, `No tiene el permiso requerido: ${permiso}`);
  }
  next();
};

const requireAnyPermiso = (...permisos) => (req, res, next) => {
  if (!permisos.some(permiso => req.admin?.tienePermiso(permiso))) {
    return forbidden(res, `Requiere al menos uno de estos permisos: ${permisos.join(', ')}`);
  }
  next();
};

/**
 * Bloquea acceso si el admin debe cambiar su contraseña.
 * Excepto la ruta de cambio de contraseña misma.
 */
const checkPasswordChange = (req, res, next) => {
  if (req.admin?.debecambiarPassword &&
      !req.path.includes('/auth/cambiar-password')) {
    return res.status(403).json({
      ok:                  false,
      debecambiarPassword: true,
      message:             'Debe cambiar su contraseña antes de continuar.',
    });
  }
  next();
};

module.exports = { protectAdmin, requireAdminRole, requirePermiso, requireAnyPermiso, checkPasswordChange };
