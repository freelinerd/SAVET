const AdminAuditLog = require('../models/AdminAuditLog');

const getRequestIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || null;
};

const logAdminAction = async (req, {
  accion,
  entidad = null,
  entidadId = null,
  descripcion = '',
  metadata = {},
} = {}) => {
  if (!accion) return null;

  try {
    return await AdminAuditLog.create({
      adminId: req.admin?.id || null,
      codigoHVP: req.admin?.codigoHVP || req.adminData?.codigoHVP || null,
      accion,
      entidad,
      entidadId: entidadId === undefined || entidadId === null ? null : String(entidadId),
      descripcion,
      ip: getRequestIp(req),
      userAgent: req.headers['user-agent'] || null,
      metadata,
    });
  } catch (err) {
    console.error('No se pudo registrar auditoria admin:', err.message);
    return null;
  }
};

module.exports = { logAdminAction };
