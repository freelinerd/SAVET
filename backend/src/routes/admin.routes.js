const express    = require('express');
const { body, validationResult } = require('express-validator');
const adminAuthService = require('../services/admin.auth.service');
const AdminUser        = require('../models/AdminUser');
const AppAuth          = require('../models/AppAuth');
const Category         = require('../models/Category');
const memberService    = require('../services/member.service');
const reqService       = require('../services/request.service');
const { protectAdmin, requireAdminRole } = require('../middleware/admin.middleware');
const R = require('../utils/response');
const { format, strip } = require('../utils/cedula');

const DEPARTAMENTOS = [
  'Médico y Salud',
  'Legal y Asesoría',
  'Administrativo',
  'Beneficios y Pagos',
  'Soporte General',
];

const router = express.Router();

// ================================================================
// AUTH DEL PANEL — /api/admin/auth/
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

router.get('/auth/me', protectAdmin, async (req, res) => {
  return R.ok(res, { admin: req.admin });
});

// ================================================================
// SOLICITUDES — /api/admin/requests/
// Filtradas automáticamente por el departamento del admin
// ================================================================

router.get('/requests/stats', protectAdmin, async (req, res, next) => {
  try {
    // Superadmin ve stats globales, otros admin ven solo su depto
    const depto = req.admin.rol === 'superadmin' ? null : req.admin.departamento;
    return R.ok(res, await reqService.getStats(depto));
  } catch (err) { next(err); }
});

router.get('/requests', protectAdmin, async (req, res, next) => {
  try {
    // El admin solo ve su departamento — el servicio aplica el filtro
    const adminUser = {
      rol:          req.admin.rol,
      departamento: req.admin.departamento, // null = ve todo (superadmin)
      cedula:       req.admin.codigoHVP,
    };
    const list = await reqService.getRequests(adminUser, req.query);
    return R.ok(res, { requests: list, total: list.length });
  } catch (err) { next(err); }
});

router.put('/requests/:id/status',
  protectAdmin,
  requireAdminRole('superadmin', 'admin'),
  [body('estado').isIn(['pendiente','en_proceso','completado','rechazado']).withMessage('Estado inválido')],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const s = await reqService.updateStatus(req.params.id, req.admin.codigoHVP, req.body);
      return R.ok(res, { solicitud: s }, 'Estado actualizado');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

// ================================================================
// GESTIÓN DE ADMINS — /api/admin/users/  (solo superadmin)
// ================================================================
router.get('/users', protectAdmin, requireAdminRole('superadmin'), async (req, res, next) => {
  try {
    const admins = await AdminUser.findAll({
      attributes: { exclude: ['password_hash'] },
      order:      [['codigo_hvp', 'ASC']],
    });
    return R.ok(res, { admins: admins.map(a => a.toPublic()), total: admins.length });
  } catch (err) { next(err); }
});

router.post('/users',
  protectAdmin,
  requireAdminRole('superadmin'),
  [
    body('codigoHVP').matches(/^HVP-[A-Z0-9]+$/).withMessage('Formato: HVP-XXX (ej: HVP-MED)'),
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('apellido').notEmpty().withMessage('Apellido requerido'),
    body('password').isLength({ min: 8 }).withMessage('Contraseña mínimo 8 caracteres'),
    body('rol').isIn(['superadmin','admin','readonly']).withMessage('Rol inválido'),
    body('departamento').optional({ nullable: true }).isIn([...DEPARTAMENTOS, null])
      .withMessage('Departamento inválido'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      // Solo el superadmin HVP-ADMIN puede crear otros superadmins
      if (req.body.rol === 'superadmin' && req.admin.codigoHVP !== 'HVP-ADMIN') {
        return R.forbidden(res, 'Solo HVP-ADMIN puede crear otros superadmins');
      }

      const existe = await AdminUser.findOne({ where: { codigoHVP: req.body.codigoHVP.toUpperCase() } });
      if (existe) return R.badRequest(res, `El código ${req.body.codigoHVP} ya está en uso`);

      const admin = await AdminUser.create({
        codigoHVP:    req.body.codigoHVP,
        nombre:       req.body.nombre,
        apellido:     req.body.apellido,
        email:        req.body.email     || null,
        telefono:     req.body.telefono  || null,
        departamento: req.body.departamento || null,
        rol:          req.body.rol,
        passwordHash: req.body.password,
      });

      return R.created(res, { admin: admin.toPublic() }, 'Administrador creado exitosamente');
    } catch (err) { next(err); }
  }
);

router.put('/users/:id',
  protectAdmin, requireAdminRole('superadmin'),
  async (req, res, next) => {
    try {
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');

      const allowed = ['nombre', 'apellido', 'email', 'telefono', 'departamento', 'rol'];
      const updates = {};
      allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

      await admin.update(updates);
      return R.ok(res, { admin: admin.toPublic() }, 'Administrador actualizado');
    } catch (err) { next(err); }
  }
);

router.patch('/users/:id/toggle',
  protectAdmin, requireAdminRole('superadmin'),
  async (req, res, next) => {
    try {
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');
      if (String(admin.id) === String(req.admin.id)) {
        return R.badRequest(res, 'No puede desactivar su propia cuenta');
      }
      admin.activo = !admin.activo;
      await admin.save();
      return R.ok(res, { activo: admin.activo }, `Cuenta ${admin.activo ? 'activada' : 'desactivada'}`);
    } catch (err) { next(err); }
  }
);

router.patch('/users/:id/reset-password',
  protectAdmin, requireAdminRole('superadmin'),
  async (req, res, next) => {
    try {
      const { nuevaPassword } = req.body;
      if (!nuevaPassword || nuevaPassword.length < 8) {
        return R.badRequest(res, 'Contraseña mínimo 8 caracteres');
      }
      const admin = await AdminUser.findByPk(req.params.id);
      if (!admin) return R.notFound(res, 'Administrador no encontrado');

      admin.passwordHash = nuevaPassword;
      await admin.save();
      return R.ok(res, null, 'Contraseña actualizada');
    } catch (err) { next(err); }
  }
);

// ================================================================
// CATEGORÍAS — /api/admin/categories/ (gestión desde el panel)
// ================================================================
router.get('/categories', protectAdmin, async (req, res, next) => {
  try {
    const cats = await Category.findAll({ order: [['orden', 'ASC']] });
    return R.ok(res, { categories: cats });
  } catch (err) { next(err); }
});

router.post('/categories',
  protectAdmin, requireAdminRole('superadmin'),
  [
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('departamento').isIn(DEPARTAMENTOS).withMessage('Departamento inválido'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const existe = await Category.findOne({ where: { nombre: req.body.nombre } });
      if (existe) return R.badRequest(res, 'Ya existe una categoría con ese nombre');

      const maxOrden = await Category.max('orden') || 0;
      const cat = await Category.create({
        nombre:       req.body.nombre,
        icono:        req.body.icono        || 'folder',
        departamento: req.body.departamento,
        descripcion:  req.body.descripcion  || null,
        orden:        maxOrden + 1,
        activo:       true,
      });
      return R.created(res, { category: cat }, 'Categoría creada');
    } catch (err) { next(err); }
  }
);

router.put('/categories/:id',
  protectAdmin, requireAdminRole('superadmin'),
  async (req, res, next) => {
    try {
      const cat = await Category.findByPk(req.params.id);
      if (!cat) return R.notFound(res, 'Categoría no encontrada');

      const allowed = ['nombre', 'icono', 'departamento', 'descripcion', 'activo', 'orden'];
      const updates = {};
      allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

      await cat.update(updates);
      return R.ok(res, { category: cat }, 'Categoría actualizada');
    } catch (err) { next(err); }
  }
);

router.patch('/categories/:id/toggle',
  protectAdmin, requireAdminRole('superadmin'),
  async (req, res, next) => {
    try {
      const cat = await Category.findByPk(req.params.id);
      if (!cat) return R.notFound(res, 'Categoría no encontrada');
      cat.activo = !cat.activo;
      await cat.save();
      return R.ok(res, { activo: cat.activo }, `Categoría ${cat.activo ? 'activada' : 'desactivada'}`);
    } catch (err) { next(err); }
  }
);

// ================================================================
// MIEMBROS — /api/admin/members/ (lectura DB Hermandad)
// ================================================================
router.get('/members/search', protectAdmin, async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 3) return R.badRequest(res, 'Escriba al menos 3 caracteres');
    const members = await memberService.searchMembers(q);
    return R.ok(res, { members, total: members.length });
  } catch (err) { next(err); }
});

router.get('/members/:cedula', protectAdmin, async (req, res, next) => {
  try {
    const member = await memberService.findMemberByCedula(req.params.cedula);
    if (!member) return R.notFound(res, 'Miembro no encontrado en el registro de la Hermandad');

    const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
    return R.ok(res, {
      member,
      tieneAccesoApp: auth !== null,
      rolApp:         auth?.rol    || null,
      activoApp:      auth?.activo || null,
    });
  } catch (err) { next(err); }
});

router.post('/members/:cedula/grant-access',
  protectAdmin, requireAdminRole('superadmin'),
  async (req, res, next) => {
    try {
      const { cedula } = req.params;
      const { pin, rol } = req.body;
      if (!pin) return R.badRequest(res, 'PIN requerido');

      const existe = await memberService.memberExists(cedula);
      if (!existe) return R.badRequest(res, 'La cédula no existe en el registro de la Hermandad');

      const yaExiste = await AppAuth.findOne({ where: { cedula: strip(cedula) } });
      if (yaExiste) return R.badRequest(res, 'Este miembro ya tiene acceso a la app');

      const auth = await AppAuth.create({ cedula: strip(cedula), pinHash: pin, rol: rol || 'member' });
      return R.created(res, { cedula: format(auth.cedula), rol: auth.rol }, 'Acceso otorgado');
    } catch (err) { next(err); }
  }
);

// Lista de departamentos disponibles (para el formulario de creación de admin)
router.get('/departamentos', protectAdmin, (_, res) => {
  return R.ok(res, { departamentos: DEPARTAMENTOS });
});

module.exports = router;