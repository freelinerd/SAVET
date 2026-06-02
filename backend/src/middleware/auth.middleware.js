const jwt     = require('jsonwebtoken');
const AppAuth = require('../models/AppAuth');
const { unauthorized, forbidden } = require('../utils/response');

const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return unauthorized(res, 'Token requerido');

    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const auth = await AppAuth.findOne({ where: { cedula: decoded.cedula } });
    if (!auth)        return unauthorized(res, 'Usuario no encontrado');
    if (!auth.activo) return unauthorized(res, 'Cuenta desactivada');

    // Adjuntamos la cédula y rol al request para usarlos en controllers
    req.user = {
      id: auth.id,
      cedula: auth.cedula,
      rol: auth.rol,
      debeCambiarPin: Boolean(auth.debeCambiarPin),
    };
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError')  return unauthorized(res, 'Token inválido');
    if (err.name === 'TokenExpiredError')  return unauthorized(res, 'Sesión expirada. Inicie sesión de nuevo.');
    next(err);
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.rol)) return forbidden(res, `Requiere rol: ${roles.join(' o ')}`);
  next();
};

const requirePinChangeComplete = (req, res, next) => {
  if (req.user?.debeCambiarPin) {
    return forbidden(res, 'Debe cambiar su PIN temporal antes de continuar');
  }
  next();
};

module.exports = { protect, requireRole, requirePinChangeComplete };
