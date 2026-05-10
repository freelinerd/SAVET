const { fail, badRequest } = require('../utils/response');

const errorMiddleware = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);

  // Errores de validación de Sequelize
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    const messages = err.errors?.map(e => e.message) || [err.message];
    return badRequest(res, 'Error de validación', messages);
  }

  // Errores de conexión SQL
  if (err.name === 'SequelizeConnectionError' || err.name === 'SequelizeConnectionRefusedError') {
    return fail(res, 'Error de conexión con la base de datos', 503);
  }

  // Error genérico
  const status  = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production'
    ? 'Error interno del servidor'
    : err.message;

  return fail(res, message, status);
};

module.exports = errorMiddleware;