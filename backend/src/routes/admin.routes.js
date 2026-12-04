const express  = require('express');
const crypto   = require('crypto');
const { Op }   = require('sequelize');
const { choiceCondition, readChoices, whereChoices } = require('../utils/queryChoices');
const { body, validationResult } = require('express-validator');
const adminAuthService = require('../services/admin.auth.service');
const AdminUser        = require('../models/AdminUser');
const AdminAuditLog    = require('../models/AdminAuditLog');
const AppAuth          = require('../models/AppAuth');
const Category         = require('../models/category');
const memberService    = require('../services/member.service');
const memberDossier    = require('../services/memberDossier.service');
const reqService       = require('../services/request.service');
const { protectAdmin, requireAdminRole, requirePermiso, requireAnyPermiso, checkPasswordChange } = require('../middleware/admin.middleware');
const {
  PERMISOS,
  ROLES,
  PERMISOS_SOLO_SUPERADMIN,
  calcularPermisos,
} = require('../utils/permisos');
const R = require('../utils/response');
const { format, strip, isValid } = require('../utils/cedula');
const { emitAreaUpdate, emitToAdmin } = require('../utils/realtime');
const { logAdminAction } = require('../utils/audit');
const { generateCodigoHVP, generateTemporaryPassword, normalizeCodigoHVP } = require('../utils/adminIdentity');

const router = express.Router();

const generateTemporaryPin = () => String(crypto.randomInt(1000, 10000));

const allowedAppRoles = new Set(['member']);
const allowedAdminRoles = new Set(Object.keys(ROLES));
const allowedPermissions = new Set(Object.values(PERMISOS));
const categoryFields = ['nombre', 'icono', 'departamento', 'descripcion', 'activo', 'orden'];

const appAuthProfileFields = [
  'nombre',
  'apellido',
  'telefono',
  'telefono2',
  'email',
  'noAfiliado',
  'rango',
  'institucionOrigen',
  'pensionNumero',
  'codigoPension',
  'fechaNacimiento',
  'fechaIngreso',
];

const cleanText = (value) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text || null;
};

const cleanPermissionList = (values = []) => {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter(value => allowedPermissions.has(value)))];
};

const invalidPermissions = (values = []) => {
  if (!Array.isArray(values)) return ['El valor debe ser una lista'];
  return [...new Set(values.filter(value => !allowedPermissions.has(value)))];
};

const canManageAdminTarget = (req, admin) =>
  req.admin.rol === 'superadmin' ||
  (
    admin.rol !== 'superadmin' &&
    (admin.departamento || null) === (req.adminData.departamento || null)
  );

const canDelegateAdminScope = (req, rol, departamento) =>
  req.admin.rol === 'superadmin' ||
  (
    rol === req.adminData.rol &&
    (departamento || null) === (req.adminData.departamento || null)
  );

const publicMemberProfile = (member, options = {}) => {
  const { includePension = false } = options;
  return {
    id: member.id,
    cedula: format(member.cedula),
    noAfiliado: member.noAfiliado || null,
    nombre: member.nombre || '',
    apellido: member.apellido || '',
    telefono: member.telefono || null,
    telefono2: member.telefono2 || null,
    email: member.email || null,
    rango: member.rango || null,
    institucionOrigen: member.institucion || member.institucionOrigen || null,
    ...(includePension ? {
      pensionNumero: member.pensionNumero || null,
      codigoPension: member.codigoPension || null,
    } : {}),
    fechaIngreso: member.fechaIngreso || null,
    fechaNacimiento: member.fechaNacimiento || null,
  };
};

const authProfile = (auth) => {
  if (!auth) return {};
  return appAuthProfileFields.reduce((profile, field) => {
    profile[field] = auth[field] || null;
    return profile;
  }, {});
};

const profileFromRequest = (payload = {}) =>
  appAuthProfileFields.reduce((profile, field) => {
    profile[field] = cleanText(payload[field]);
    return profile;
  }, {});

const pickCategoryFields = (payload = {}) =>
  categoryFields.reduce((result, field) => {
    if (Object.prototype.hasOwnProperty.call(payload, field)) result[field] = payload[field];
    return result;
  }, {});

const mergedAccessProfile = (auth, member = null, options = {}) => {
  const { includePension = false } = options;
  const official = member ? publicMemberProfile(member, options) : {};
  const local = authProfile(auth);
  return {
    id: official.id || null,
    cedula: format(auth?.cedula || official.cedula),
    noAfiliado: official.noAfiliado || local.noAfiliado || null,
    nombre: official.nombre || local.nombre || '',
    apellido: official.apellido || local.apellido || '',
    telefono: local.telefono || official.telefono || null,
    telefono2: local.telefono2 || official.telefono2 || null,
    email: local.email || official.email || null,
    rango: official.rango || local.rango || null,
    institucionOrigen: official.institucionOrigen || local.institucionOrigen || null,
    ...(includePension ? {
      pensionNumero: official.pensionNumero || local.pensionNumero || null,
      codigoPension: official.codigoPension || local.codigoPension || null,
    } : {}),
    fechaIngreso: official.fechaIngreso || local.fechaIngreso || null,
    fechaNacimiento: official.fechaNacimiento || local.fechaNacimiento || null,
    enHermandad: member !== null,
    origenRegistro: member ? 'hermandad' : (auth?.origenRegistro || 'manual'),
  };
};

// Aplicar checkPasswordChange a todas las rutas excepto auth
router.use((req, res, next) => {
  if (req.path.startsWith('/auth')) return next();
  protectAdmin(req, res, () => checkPasswordChange(req, res, next));
});

// ================================================================
// AUTH — /api/admin/auth/
// ================================================================
router.post('/auth/login',
  [
    body('codigoHVP').notEmpty().withMessage('Código HVP requerido'),
    body('password').notEmpty().withMessage('Contraseña requerida'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());
      const result = await adminAuthService.loginAdmin(req.body.codigoHVP, req.body.password);
      return R.ok(res, result, 'Bienvenido al panel administrativo');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

// Cambiar contraseña — obligatorio en primer login
router.post('/auth/cambiar-password',
  protectAdmin,
  [
    body('passwordActual').notEmpty().withMessage('Contraseña actual requerida'),
    body('nuevaPassword').isLength({ min: 8 }).withMessage('Mínimo 8 caracteres'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());
      const result = await adminAuthService.cambiarPassword(
        req.admin.id, req.body.passwordActual, req.body.nuevaPassword
      );
      return R.ok(res, result, 'Contraseña actualizada exitosamente');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

router.get('/auth/me', protectAdmin, async (req, res) => {
  return R.ok(res, { admin: req.adminData });
});

// ================================================================
// SISTEMA — roles y permisos disponibles
// ================================================================
router.get('/sistema/roles',
  requireAnyPermiso(PERMISOS.GESTIONAR_ADMINS, PERMISOS.GESTIONAR_PERMISOS),
  (_, res) => {
  return R.ok(res, {
    roles: Object.entries(ROLES).map(([key, val]) => ({
      key,
      label:        val.label,
      descripcion:  val.descripcion,
      permisos:     val.permisos,
      departamento: val.departamento || null,
    })),
  });
  }
);

router.get('/sistema/permisos',
  requireAdminRole('superadmin'),
  requirePermiso(PERMISOS.GESTIONAR_PERMISOS),
  (_, res) => {
  return R.ok(res, { permisos: Object.entries(PERMISOS)
    .filter(([, val]) => val !== PERMISOS.GESTIONAR_ACCESOS)
    .map(([key, val]) => ({
    key, valor: val,
    label: val.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    soloSuperadmin: PERMISOS_SOLO_SUPERADMIN.has(val),
  })) });
});

router.get('/logs',
  requirePermiso(PERMISOS.VER_LOGS),
  async (req, res, next) => {
    try {
      const where = whereChoices(req.query, 'accion', 'entidad');
      if (req.query.codigoHVP) where.codigoHVP = normalizeCodigoHVP(req.query.codigoHVP);
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
      if (q) {
        const like = AdminAuditLog.sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
        where[Op.or] = ['codigoHVP', 'accion', 'entidad', 'descripcion'].map(field => ({ [field]: { [like]: `%${q}%` } }));
      }

      const limit = Math.min(parseInt(req.query.limit, 10) || 100, 300);
      const logs = await AdminAuditLog.findAll({
        where,
        order: [['created_at', 'DESC']],
        limit,
      });

      return R.ok(res, {
        logs: logs.map(log => ({
          id: log.id,
          adminId: log.adminId,
          codigoHVP: log.codigoHVP,
          accion: log.accion,
          entidad: log.entidad,
          entidadId: log.entidadId,
          descripcion: log.descripcion,
          ip: log.ip,
          userAgent: log.userAgent,
          metadata: log.metadata,
          creadaEn: log.created_at,
        })),
        total: logs.length,
      });
    } catch (err) { next(err); }
  }
);

// ================================================================
// GESTIÓN DE ADMINS — /api/admin/users/
// ================================================================
router.get('/users', requireAnyPermiso(PERMISOS.VER_ADMINS, PERMISOS.GESTIONAR_ADMINS, PERMISOS.GESTIONAR_PERMISOS), async (req, res, next) => {
  try {
    const admins = await AdminUser.findAll({ order: [['codigo_hvp', 'ASC']] });
    return R.ok(res, { admins: admins.map(a => a.toPublic()), total: admins.length });
  } catch (err) { next(err); }
});

router.get('/users/sugerir-codigo',
  requirePermiso(PERMISOS.GESTIONAR_ADMINS),
  async (req, res, next) => {
    try {
      const codigoHVP = await generateCodigoHVP(req.query);
      return R.ok(res, { codigoHVP });
    } catch (err) { next(err); }
  }
);

router.post('/users',
  requirePermiso(PERMISOS.GESTIONAR_ADMINS),
  [
    body('codigoHVP').optional({ checkFalsy: true }).matches(/^HVP-?[A-Z0-9]+$/).withMessage('Formato: HVPXXX o HVP-XXX'),
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('apellido').notEmpty().withMessage('Apellido requerido'),
    body('passwordTemporal').optional({ checkFalsy: true }).isLength({ min: 6 }).withMessage('Contraseña mínimo 6 caracteres'),
    body('rol').isIn(Object.keys(ROLES)).withMessage('Rol inválido'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const codigoHVP = req.body.codigoHVP
        ? normalizeCodigoHVP(req.body.codigoHVP)
        : await generateCodigoHVP(req.body);
      const passwordTemporal = req.body.passwordTemporal || generateTemporaryPassword();

      // Solo superadmin puede crear otros superadmins
      if (req.body.rol === 'superadmin' && req.admin.rol !== 'superadmin') {
        return R.forbidden(res, 'Solo un superadmin puede crear otro superadmin');
      }

      const existe = await AdminUser.findOne({
        where: { codigoHVP }
      });
      if (existe) return R.badRequest(res, `El codigo ${codigoHVP} ya esta en uso`);

      const rolInfo = ROLES[req.body.rol];
      const departamento = req.body.departamento || rolInfo.departamento || null;
      if (!canDelegateAdminScope(req, req.body.rol, departamento)) {
        return R.forbidden(res, 'Solo un superadmin puede crear administradores de otro rol o departamento');
      }

      const admin = await AdminUser.create({
        codigoHVP,
        nombre:              req.body.nombre,
        apellido:            req.body.apellido,
        email:               req.body.email     || null,
        telefono:            req.body.telefono  || null,
        rol:                 req.body.rol,
        departamento,
        passwordHash:        passwordTemporal,
        debecambiarPassword: true,   // siempre temporal al crear
        permisosAgregados:   [],
        permisosRemovidos:   [],
      });

      emitAreaUpdate(req, 'admins', 'admin_creado', {
        id: admin.id,
        codigoHVP: admin.codigoHVP,
        rol: admin.rol,
      }, {
        tipo: 'success',
        titulo: 'Admin HVP creado',
        mensaje: `${admin.codigoHVP} fue creado con contrasena temporal`,
      });

      await logAdminAction(req, {
        accion: 'admin.crear',
        entidad: 'AdminUser',
        entidadId: admin.id,
        descripcion: `Creo el admin ${admin.codigoHVP}`,
        metadata: { codigoHVP: admin.codigoHVP, rol: admin.rol, departamento: admin.departamento },
      });

      return R.created(res, { admin: admin.toPublic(), passwordTemporal },
        `Admin ${admin.codigoHVP} creado. Contraseña temporal: ${passwordTemporal}`);
    } catch (err) { next(err); }
  }
);

// Editar admin — datos básicos
router.put('/users/:id',
  requirePermiso(PERMISOS.GESTIONAR_ADMINS),
  async (req, res, next) => {
    try {
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');
      if (!canManageAdminTarget(req, admin)) {
        return R.forbidden(res, 'Solo un superadmin puede editar cuentas de otro alcance');
      }
      if (req.body.rol && !allowedAdminRoles.has(req.body.rol)) {
        return R.badRequest(res, 'Rol invalido');
      }
      if (req.body.rol === 'superadmin' && req.admin.rol !== 'superadmin') {
        return R.forbidden(res, 'Solo un superadmin puede asignar ese rol');
      }
      if (
        req.admin.rol !== 'superadmin' &&
        (req.body.rol !== undefined || req.body.departamento !== undefined)
      ) {
        return R.forbidden(res, 'Solo un superadmin puede cambiar roles o departamentos');
      }

      const allowed = ['nombre', 'apellido', 'email', 'telefono', 'departamento', 'rol'];
      const updates = {};
      allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
      await admin.update(updates);

      emitAreaUpdate(req, 'admins', 'admin_actualizado', {
        id: admin.id,
        codigoHVP: admin.codigoHVP,
      }, {
        tipo: 'info',
        titulo: 'Admin HVP actualizado',
        mensaje: `${admin.codigoHVP} fue actualizado`,
      });
      emitToAdmin(req, admin.id, 'perfil_actualizado', { reason: 'datos_admin' });
      await logAdminAction(req, {
        accion: 'admin.actualizar',
        entidad: 'AdminUser',
        entidadId: admin.id,
        descripcion: `Actualizo el admin ${admin.codigoHVP}`,
        metadata: updates,
      });

      return R.ok(res, { admin: admin.toPublic() }, 'Administrador actualizado');
    } catch (err) { next(err); }
  }
);

// Editar permisos individuales de un admin
router.put('/users/:id/permisos',
  requireAdminRole('superadmin'),
  requirePermiso(PERMISOS.GESTIONAR_PERMISOS),
  async (req, res, next) => {
    try {
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');
      const invalidos = [
        ...invalidPermissions(req.body.permisosAgregados),
        ...invalidPermissions(req.body.permisosRemovidos),
      ];
      if (invalidos.length) {
        return R.badRequest(res, `Permisos invalidos: ${[...new Set(invalidos)].join(', ')}`);
      }
      const permisosAgregados = cleanPermissionList(req.body.permisosAgregados);
      const permisosRemovidos = cleanPermissionList(req.body.permisosRemovidos);
      const repetidos = permisosAgregados.filter(permiso => permisosRemovidos.includes(permiso));
      if (repetidos.length) {
        return R.badRequest(res, `Un permiso no puede agregarse y retirarse a la vez: ${repetidos.join(', ')}`);
      }
      if (admin.rol === 'superadmin' && (permisosAgregados.length || permisosRemovidos.length)) {
        return R.badRequest(res, 'El superadmin siempre conserva acceso total y no admite overrides');
      }
      const restringidos = permisosAgregados.filter(permiso => PERMISOS_SOLO_SUPERADMIN.has(permiso));
      if (admin.rol !== 'superadmin' && restringidos.length) {
        return R.badRequest(res, `Permisos reservados al superadmin: ${restringidos.join(', ')}`);
      }

      await admin.update({
        permisosAgregados,
        permisosRemovidos,
      });

      emitAreaUpdate(req, 'admins', 'admin_permisos_actualizados', {
        id: admin.id,
        codigoHVP: admin.codigoHVP,
      }, {
        tipo: 'info',
        titulo: 'Permisos actualizados',
        mensaje: `Permisos actualizados para ${admin.codigoHVP}`,
      });
      emitToAdmin(req, admin.id, 'perfil_actualizado', { reason: 'permisos' });
      await logAdminAction(req, {
        accion: 'admin.permisos',
        entidad: 'AdminUser',
        entidadId: admin.id,
        descripcion: `Actualizo permisos de ${admin.codigoHVP}`,
        metadata: {
          permisosAgregados,
          permisosRemovidos,
        },
      });

      return R.ok(res, {
        admin:             admin.toPublic(),
        permisosEfectivos: admin.getPermisos(),
      }, 'Permisos actualizados');
    } catch (err) { next(err); }
  }
);

// Activar / desactivar
router.patch('/users/:id/toggle',
  requirePermiso(PERMISOS.GESTIONAR_ADMINS),
  async (req, res, next) => {
    try {
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');
      if (admin.id === req.admin.id) return R.badRequest(res, 'No puede desactivar su propia cuenta');
      if (!canManageAdminTarget(req, admin)) {
        return R.forbidden(res, 'Solo un superadmin puede cambiar el estado de cuentas de otro alcance');
      }

      admin.activo = !admin.activo;
      await admin.save();
      emitAreaUpdate(req, 'admins', 'admin_actualizado', {
        id: admin.id,
        codigoHVP: admin.codigoHVP,
        activo: admin.activo,
      }, {
        tipo: 'info',
        titulo: 'Estado de admin actualizado',
        mensaje: `${admin.codigoHVP} fue ${admin.activo ? 'activado' : 'desactivado'}`,
      });
      emitToAdmin(req, admin.id, 'perfil_actualizado', { reason: 'estado_admin' });
      await logAdminAction(req, {
        accion: admin.activo ? 'admin.activar' : 'admin.desactivar',
        entidad: 'AdminUser',
        entidadId: admin.id,
        descripcion: `${admin.activo ? 'Activo' : 'Desactivo'} el admin ${admin.codigoHVP}`,
      });
      return R.ok(res, { activo: admin.activo });
    } catch (err) { next(err); }
  }
);

// Resetear contraseña — vuelve a ser temporal
router.patch('/users/:id/reset-password',
  requirePermiso(PERMISOS.GESTIONAR_ADMINS),
  async (req, res, next) => {
    try {
      const nuevaPassword = req.body?.nuevaPassword || generateTemporaryPassword();
      if (nuevaPassword.length < 6) {
        return R.badRequest(res, 'Contraseña mínimo 6 caracteres');
      }
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');
      if (!canManageAdminTarget(req, admin)) {
        return R.forbidden(res, 'Solo un superadmin puede reiniciar la clave de cuentas de otro alcance');
      }

      admin.passwordHash        = nuevaPassword;
      admin.debecambiarPassword = true; // vuelve a ser temporal
      await admin.save();

      emitAreaUpdate(req, 'admins', 'admin_actualizado', {
        id: admin.id,
        codigoHVP: admin.codigoHVP,
        requiereCambioPassword: true,
      }, {
        tipo: 'warning',
        titulo: 'Contrasena temporal asignada',
        mensaje: `${admin.codigoHVP} debera cambiarla en su proximo login`,
      });
      emitToAdmin(req, admin.id, 'perfil_actualizado', { reason: 'password_temporal' });
      await logAdminAction(req, {
        accion: 'admin.reset_password',
        entidad: 'AdminUser',
        entidadId: admin.id,
        descripcion: `Asigno contrasena temporal a ${admin.codigoHVP}`,
      });

      return R.ok(res, { passwordTemporal: nuevaPassword },
        `Contraseña reseteada. El admin debe cambiarla en su próximo login.`);
    } catch (err) { next(err); }
  }
);

// ================================================================
// SOLICITUDES — filtradas por permisos
// ================================================================
router.get('/requests/stats', requirePermiso(PERMISOS.VER_SOLICITUDES), async (req, res, next) => {
  try {
    const depto = req.admin.rol === 'superadmin' ? null : req.adminData.departamento;
    return R.ok(res, await reqService.getStats(depto));
  } catch (err) { next(err); }
});

router.get('/requests', requirePermiso(PERMISOS.VER_SOLICITUDES), async (req, res, next) => {
  try {
    const adminUser = {
      rol: req.admin.rol,
      departamento: req.admin.rol === 'superadmin' ? null : req.adminData.departamento,
    };
    const list = await reqService.getRequests(adminUser, req.query);
    return R.ok(res, { requests: list, total: list.length });
  } catch (err) { next(err); }
});

router.put('/requests/:id/status',
  requirePermiso(PERMISOS.GESTIONAR_SOLICITUDES),
  [body('estado').isIn(['pendiente','en_proceso','completado','rechazado']).withMessage('Estado inválido')],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());
      const depto = req.admin.rol === 'superadmin' ? null : req.adminData.departamento;
      const s = await reqService.updateStatus(req.params.id, req.admin.codigoHVP, req.body, depto);
      emitAreaUpdate(req, 'solicitudes', 'solicitud_actualizada', {
        id: s.id,
        estado: s.estado,
        departamento: s.departamento,
        atendidaPor: req.admin.codigoHVP,
      }, {
        tipo: 'info',
        titulo: 'Solicitud actualizada',
        mensaje: `Solicitud #${s.id} marcada como ${s.estado}`,
      }, s.departamento ? [`solicitudes:${s.departamento}`] : []);
      await logAdminAction(req, {
        accion: 'solicitud.estado',
        entidad: 'Solicitud',
        entidadId: s.id,
        descripcion: `Cambio solicitud #${s.id} a ${s.estado}`,
        metadata: { estado: s.estado, comentario: req.body.comentario || '' },
      });
      return R.ok(res, { solicitud: s }, 'Estado actualizado');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

// ================================================================
// CATEGORÍAS
// ================================================================
router.get('/categories', requirePermiso(PERMISOS.GESTIONAR_CATEGORIAS), async (req, res, next) => {
  try {
    const cats = await Category.findAll({ order: [['orden', 'ASC']] });
    return R.ok(res, { categories: cats });
  } catch (err) { next(err); }
});

router.post('/categories', requirePermiso(PERMISOS.GESTIONAR_CATEGORIAS), async (req, res, next) => {
  try {
    const categoryPayload = pickCategoryFields(req.body);
    const cat = await Category.create(categoryPayload);
    emitAreaUpdate(req, 'categorias', 'categoria_creada', {
      id: cat.id,
      nombre: cat.nombre,
    }, {
      tipo: 'success',
      titulo: 'Categoria creada',
      mensaje: `${cat.nombre} fue agregada`,
    });
    await logAdminAction(req, {
      accion: 'categoria.crear',
      entidad: 'Category',
      entidadId: cat.id,
      descripcion: `Creo la categoria ${cat.nombre}`,
      metadata: categoryPayload,
    });
    return R.created(res, { category: cat });
  } catch (err) { next(err); }
});

router.put('/categories/:id', requirePermiso(PERMISOS.GESTIONAR_CATEGORIAS), async (req, res, next) => {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return R.notFound(res, 'Categoría no encontrada');
    const categoryPayload = pickCategoryFields(req.body);
    await cat.update(categoryPayload);
    emitAreaUpdate(req, 'categorias', 'categoria_actualizada', {
      id: cat.id,
      nombre: cat.nombre,
      activo: cat.activo,
    }, {
      tipo: 'info',
      titulo: 'Categoria actualizada',
      mensaje: `${cat.nombre} fue actualizada`,
    });
    await logAdminAction(req, {
      accion: 'categoria.actualizar',
      entidad: 'Category',
      entidadId: cat.id,
      descripcion: `Actualizo la categoria ${cat.nombre}`,
      metadata: categoryPayload,
    });
    return R.ok(res, { category: cat });
  } catch (err) { next(err); }
});

router.patch('/categories/:id/toggle', requirePermiso(PERMISOS.GESTIONAR_CATEGORIAS), async (req, res, next) => {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return R.notFound(res, 'Categoría no encontrada');
    cat.activo = !cat.activo;
    await cat.save();
    emitAreaUpdate(req, 'categorias', 'categoria_actualizada', {
      id: cat.id,
      nombre: cat.nombre,
      activo: cat.activo,
    }, {
      tipo: 'info',
      titulo: 'Categoria actualizada',
      mensaje: `${cat.nombre} fue ${cat.activo ? 'activada' : 'desactivada'}`,
    });
    await logAdminAction(req, {
      accion: cat.activo ? 'categoria.activar' : 'categoria.desactivar',
      entidad: 'Category',
      entidadId: cat.id,
      descripcion: `${cat.activo ? 'Activo' : 'Desactivo'} la categoria ${cat.nombre}`,
    });
    return R.ok(res, { activo: cat.activo });
  } catch (err) { next(err); }
});

// ================================================================
// MIEMBROS
// ================================================================
router.get('/members',
  requirePermiso(PERMISOS.VER_MIEMBROS),
  async (req, res, next) => {
    try {
      const options = memberService.readDirectoryFilters(req.query);
      if (!options) return R.badRequest(res, 'Filtro u orden no válido');
      const page = await memberService.listMembers(options);
      return R.ok(res, {
        ...page,
        members: page.members.map(({ id, cedula, noAfiliado, nombre, apellido, telefono }) =>
          ({ id, cedula: format(cedula), noAfiliado, nombre, apellido, telefono })
        ),
      });
    } catch (err) { next(err); }
  }
);

router.get('/members/search',
  requireAnyPermiso(PERMISOS.VER_MIEMBROS, PERMISOS.CREAR_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS, PERMISOS.EDITAR_MIEMBROS),
  async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 3) return R.badRequest(res, 'Escriba al menos 3 caracteres');
    const members = await memberService.searchMembers(q);
    return R.ok(res, { members: members.map(member => publicMemberProfile(member)), total: members.length });
  } catch (err) { next(err); }
  }
);

router.get('/members/:cedula',
  requireAnyPermiso(PERMISOS.VER_MIEMBROS, PERMISOS.CREAR_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS, PERMISOS.EDITAR_MIEMBROS),
  async (req, res, next) => {
  try {
    if (!isValid(req.params.cedula)) return R.badRequest(res, 'Formato de cedula invalido');
    const member = await memberService.findMemberByCedula(req.params.cedula);
    const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
    const profileOptions = {
      includePension: req.admin.tienePermiso(PERMISOS.VER_PENSION_MIEMBROS),
    };
    const memberProfile = member ? publicMemberProfile(member, profileOptions) : null;
    return R.ok(res, {
      member: memberProfile,
      profile: auth ? mergedAccessProfile(auth, member, profileOptions) : memberProfile,
      enHermandad: member !== null,
      tieneAccesoApp: auth !== null,
      rolApp: auth?.rol || null,
      activoApp: auth?.activo ?? null,
      cedula: format(req.params.cedula),
    });
  } catch (err) { next(err); }
});

router.get('/members/:cedula/dossier',
  requireAnyPermiso(PERMISOS.VER_MIEMBROS, PERMISOS.CREAR_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS, PERMISOS.EDITAR_MIEMBROS),
  async (req, res, next) => {
    try {
      if (!isValid(req.params.cedula)) return R.badRequest(res, 'Formato de cedula invalido');
      const dossier = await memberDossier.getMemberDossier(req.params.cedula, {
        servicios: req.admin.tienePermiso(PERMISOS.VER_SERVICIOS_MIEMBROS),
        pension: req.admin.tienePermiso(PERMISOS.VER_PENSION_MIEMBROS),
        descuentos: req.admin.tienePermiso(PERMISOS.VER_DESCUENTOS_MIEMBROS),
        datosFinancieros: req.admin.tienePermiso(PERMISOS.VER_DATOS_FINANCIEROS_MIEMBROS),
        solicitudes: req.admin.tienePermiso(PERMISOS.VER_SOLICITUDES),
        solicitudesDepartamento: req.admin.rol === 'superadmin' ? null : req.adminData.departamento,
        emergencias: req.admin.tienePermiso(PERMISOS.VER_EMERGENCIAS),
        telemedicina: req.admin.tienePermiso(PERMISOS.VER_TELEMEDICINA),
        registros: req.admin.tienePermiso(PERMISOS.VER_REGISTROS),
      });
      await logAdminAction(req, {
        accion: 'miembro.consultar_ficha',
        entidad: 'MiembroHermandad',
        entidadId: dossier.miembro?.id || strip(req.params.cedula),
        descripcion: `Consulto ficha de miembro ${format(req.params.cedula)}`,
        metadata: {
          cedula: dossier.cedula,
          enHermandad: dossier.enHermandad,
          tieneAccesoApp: dossier.tieneAccesoApp,
        },
      });
      if (
        dossier.visibilidad.pension
        || dossier.visibilidad.descuentos
        || dossier.visibilidad.datosFinancieros
      ) {
        await logAdminAction(req, {
          accion: 'miembro.consultar_finanzas',
          entidad: 'MiembroHermandad',
          entidadId: dossier.miembro?.id || strip(req.params.cedula),
          descripcion: `Consulto datos protegidos de miembro ${format(req.params.cedula)}`,
          metadata: {
            cedula: dossier.cedula,
            pension: dossier.visibilidad.pension,
            descuentos: dossier.visibilidad.descuentos,
            datosFinancieros: dossier.visibilidad.datosFinancieros,
          },
        });
      }
      return R.ok(res, { dossier });
    } catch (err) { next(err); }
  }
);

router.post('/members/:cedula/grant-access',
  requireAnyPermiso(PERMISOS.CREAR_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS),
  async (req, res, next) => {
    try {
      const { cedula } = req.params;
      const { rol } = req.body || {};
      const profilePayload = profileFromRequest(req.body?.perfil || req.body || {});
      const pinTemporal = String(req.body?.pin || generateTemporaryPin());
      if (!isValid(cedula)) return R.badRequest(res, 'Formato de cedula invalido');
      if (rol && !allowedAppRoles.has(rol)) return R.badRequest(res, 'Rol de app invalido');
      if (!/^\d{4}$/.test(String(pinTemporal))) {
        return R.badRequest(res, 'PIN debe ser 4 digitos numericos');
      }

      const member = await memberService.findMemberByCedula(cedula);
      if (!member && (!profilePayload.nombre || !profilePayload.apellido)) {
        return R.badRequest(res, 'Nombre y apellido son requeridos cuando la cedula no aparece en la Hermandad');
      }

      const yaExiste = await AppAuth.findOne({ where: { cedula: strip(cedula) } });
      if (yaExiste) return R.badRequest(res, 'Este miembro ya tiene acceso');

      const auth = await AppAuth.create({
        cedula: strip(cedula),
        pinHash: pinTemporal,
        rol: rol || 'member',
        debeCambiarPin: true,
        ...profilePayload,
        origenRegistro: member ? 'hermandad' : 'manual',
      });
      const memberProfile = mergedAccessProfile(auth, member, {
        includePension: req.admin.tienePermiso(PERMISOS.VER_PENSION_MIEMBROS),
      });

      emitAreaUpdate(req, 'usuarios_app', 'usuario_app_creado', {
        cedula: format(auth.cedula),
        rol: auth.rol,
        nombre: `${memberProfile.nombre} ${memberProfile.apellido}`.trim(),
      }, {
        tipo: 'success',
        titulo: 'Acceso otorgado',
        mensaje: `Acceso creado para ${memberProfile.nombre || format(auth.cedula)}`,
      });

      await logAdminAction(req, {
        accion: 'usuario_app.crear_acceso',
        entidad: 'AppAuth',
        entidadId: auth.id,
        descripcion: `Otorgo acceso app a ${format(auth.cedula)}`,
        metadata: {
          cedula: format(auth.cedula),
          rol: auth.rol,
          noAfiliado: memberProfile.noAfiliado,
          enHermandad: member !== null,
        },
      });

      return R.created(res, {
        cedula: format(auth.cedula),
        rol: auth.rol,
        pinTemporal,
        member: memberProfile,
      }, 'Acceso otorgado');
    } catch (err) { next(err); }
  }
);

router.get('/app-users',
  requireAnyPermiso(PERMISOS.VER_MIEMBROS, PERMISOS.CREAR_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS, PERMISOS.EDITAR_MIEMBROS),
  async (req, res, next) => {
    try {
      const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 200, 1), 200);
      const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
      const exactColumns = req.query.exactColumns === '1';
      const ranks = readChoices(req.query.rangos);
      const filters = {};
      for (const key of ['nombre', 'cedula', 'afiliado', 'rango']) {
        const value = req.query[key] ?? '';
        if (typeof value !== 'string' || value.length > 120) return R.badRequest(res, 'Filtro no válido');
        filters[key] = value.trim();
      }
      const where = {};
      const conditions = [];
      const roles = readChoices(req.query.rol).filter(value => value === 'member' || value === 'admin');
      const states = readChoices(req.query.estado).filter(value => value === 'activo' || value === 'inactivo');
      if (roles.length) where.rol = choiceCondition(roles);
      if (states.length) where.activo = choiceCondition(states.map(value => value === 'activo'));
      if (isValid(q)) conditions.push({ cedula: strip(q) });
      if (filters.cedula) {
        const digits = strip(filters.cedula);
        if (!/^\d+$/.test(digits)) return R.ok(res, { users: [], total: 0, limit, offset });
        conditions.push({ cedula: exactColumns || isValid(digits) ? digits : { [Op.like]: `%${digits}%` } });
      }
      if (conditions.length) where[Op.and] = conditions;
      const order = [['cedula', 'ASC'], ['id', 'ASC']];
      const general = isValid(q) ? '' : q;
      let auths;
      let count;
      if (general || filters.nombre || filters.afiliado || filters.rango || ranks.length) {
        // Match the displayed identity before pagination, including official data for old accounts.
        const candidates = await AppAuth.findAll({ where, order, raw: true,
          attributes: ['id', 'cedula', 'nombre', 'apellido', 'noAfiliado', 'rango'] });
        const official = await memberService.listAccessIdentities(candidates.map(row => strip(row.cedula)));
        const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const matches = (value, query) => normalize(value).includes(normalize(query));
        const exact = value => String(value ?? '').trim().toLowerCase();
        const matchesColumn = (value, filter) => !filter || (exactColumns ? exact(value) === exact(filter) : matches(value, filter));
        const selectedRanks = new Set(ranks.map(exact));
        const filtered = candidates.filter(row => {
          const member = official.get(strip(row.cedula)) || {};
          const name = `${member.nombre || row.nombre || ''} ${member.apellido || row.apellido || ''}`;
          const reversedName = `${member.apellido || row.apellido || ''} ${member.nombre || row.nombre || ''}`;
          const affiliation = member.noAfiliado || row.noAfiliado;
          const rank = member.rango || row.rango;
          return (matches(name, general) || matches(reversedName, general) || matches(affiliation, general) || matches(row.cedula, strip(general)))
            && (matchesColumn(name, filters.nombre) || (!exactColumns && matchesColumn(reversedName, filters.nombre)))
            && matchesColumn(affiliation, filters.afiliado) && matchesColumn(rank, filters.rango)
            && (!ranks.length || selectedRanks.has(exact(rank)));
        });
        count = filtered.length;
        const ids = filtered.slice(offset, offset + limit).map(row => row.id);
        auths = ids.length ? await AppAuth.findAll({ where: { id: { [Op.in]: ids } }, order }) : [];
      } else {
        ({ rows: auths, count } = await AppAuth.findAndCountAll({ where, order, limit, offset }));
      }
      const users = await Promise.all(auths.map(async (a) => {
        const member = await memberService.findMemberByCedula(a.cedula);
        const profile = mergedAccessProfile(a, member, {
          includePension: req.admin.tienePermiso(PERMISOS.VER_PENSION_MIEMBROS),
        });
        return {
          ...profile,
          id: a.id,
          cedula: format(a.cedula),
          rol: a.rol,
          activo: a.activo,
          ultimoAcceso: a.ultimoAcceso,
        };
      }));
      return R.ok(res, { users, total: count, limit, offset });
    } catch (err) { next(err); }
  }
);

router.get('/app-users-stats',
  requireAnyPermiso(PERMISOS.VER_MIEMBROS, PERMISOS.CREAR_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS, PERMISOS.EDITAR_MIEMBROS),
  async (_req, res, next) => {
    try {
      const total = await AppAuth.count();
      return R.ok(res, { total });
    } catch (err) { next(err); }
  }
);

router.put('/app-users/:cedula',
  requirePermiso(PERMISOS.EDITAR_MIEMBROS),
  async (req, res, next) => {
    try {
      const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
      if (!auth) return R.notFound(res, 'Usuario no encontrado');

      const profilePayload = profileFromRequest(req.body?.perfil || req.body || {});
      if (!profilePayload.nombre || !profilePayload.apellido) {
        return R.badRequest(res, 'Nombre y apellido son requeridos');
      }

      appAuthProfileFields.forEach(field => { auth[field] = profilePayload[field]; });
      if (req.body?.rol) {
        if (!allowedAppRoles.has(req.body.rol)) return R.badRequest(res, 'Rol de app invalido');
        auth.rol = req.body.rol;
      }
      await auth.save();

      const member = await memberService.findMemberByCedula(auth.cedula);
      const profile = mergedAccessProfile(auth, member, {
        includePension: req.admin.tienePermiso(PERMISOS.VER_PENSION_MIEMBROS),
      });
      emitAreaUpdate(req, 'usuarios_app', 'usuario_app_actualizado', {
        cedula: format(auth.cedula),
        accion: 'perfil_actualizado',
      }, {
        tipo: 'info',
        titulo: 'Perfil actualizado',
        mensaje: `Datos actualizados para ${profile.nombre || format(auth.cedula)}`,
      });
      await logAdminAction(req, {
        accion: 'usuario_app.editar_perfil',
        entidad: 'AppAuth',
        entidadId: auth.id,
        descripcion: `Edito perfil de acceso app ${format(auth.cedula)}`,
        metadata: { cedula: format(auth.cedula), enHermandad: member !== null },
      });
      return R.ok(res, { user: { id: auth.id, rol: auth.rol, activo: auth.activo, ...profile } }, 'Usuario actualizado');
    } catch (err) { next(err); }
  }
);

router.patch('/app-users/:cedula/toggle',
  requireAnyPermiso(PERMISOS.CAMBIAR_ESTADO_ACCESOS_APP, PERMISOS.GESTIONAR_ACCESOS),
  async (req, res, next) => {
    try {
      const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
      if (!auth) return R.notFound(res, 'Usuario no encontrado');
      auth.activo = !auth.activo;
      await auth.save();
      emitAreaUpdate(req, 'usuarios_app', 'usuario_app_actualizado', {
        cedula: format(auth.cedula),
        activo: auth.activo,
      }, {
        tipo: 'info',
        titulo: 'Acceso actualizado',
        mensaje: `Cuenta ${format(auth.cedula)} ${auth.activo ? 'activada' : 'desactivada'}`,
      });
      await logAdminAction(req, {
        accion: auth.activo ? 'usuario_app.activar' : 'usuario_app.desactivar',
        entidad: 'AppAuth',
        entidadId: auth.id,
        descripcion: `${auth.activo ? 'Activo' : 'Desactivo'} acceso app ${format(auth.cedula)}`,
      });
      return R.ok(res, { activo: auth.activo }, `Cuenta ${auth.activo ? 'activada' : 'desactivada'}`);
    } catch (err) { next(err); }
  }
);

router.patch('/app-users/:cedula/reset-pin',
  requireAnyPermiso(PERMISOS.RESTABLECER_PIN_APP, PERMISOS.GESTIONAR_ACCESOS),
  async (req, res, next) => {
    try {
      const nuevoPin = String(req.body?.nuevoPin || generateTemporaryPin());
      if (!/^\d{4}$/.test(String(nuevoPin))) {
        return R.badRequest(res, 'PIN debe ser 4 digitos numericos');
      }
      const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
      if (!auth) return R.notFound(res, 'Usuario no encontrado');
      auth.pinHash = nuevoPin;
      auth.debeCambiarPin = true;
      auth.intentosFallidos = 0;
      auth.bloqueadoHasta = null;
      await auth.save();
      const member = await memberService.findMemberByCedula(auth.cedula);
      const memberProfile = mergedAccessProfile(auth, member, {
        includePension: req.admin.tienePermiso(PERMISOS.VER_PENSION_MIEMBROS),
      });
      emitAreaUpdate(req, 'usuarios_app', 'usuario_app_actualizado', {
        cedula: format(auth.cedula),
        accion: 'pin_actualizado',
      }, {
        tipo: 'info',
        titulo: 'PIN actualizado',
        mensaje: `PIN actualizado para ${format(auth.cedula)}`,
      });
      await logAdminAction(req, {
        accion: 'usuario_app.reset_pin',
        entidad: 'AppAuth',
        entidadId: auth.id,
        descripcion: `Actualizo PIN de ${format(auth.cedula)}`,
      });
      return R.ok(res, {
        cedula: format(auth.cedula),
        rol: auth.rol,
        pinTemporal: nuevoPin,
        member: memberProfile,
      }, 'PIN actualizado exitosamente');
    } catch (err) { next(err); }
  }
);

// ================================================================
// DEPARTAMENTOS
// ================================================================
router.get('/departamentos', requirePermiso(PERMISOS.GESTIONAR_ADMINS), (_, res) => {
  const deptos = [
    'Médico y Salud', 'Legal y Asesoría',
    'Administrativo', 'Beneficios y Pagos', 'Atención al Miembro',
    'Recepción y Servicio', 'Soporte General',
  ];
  return R.ok(res, { departamentos: deptos });
});

module.exports = router;
