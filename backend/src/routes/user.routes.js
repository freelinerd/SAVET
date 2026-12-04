const express = require('express');
const User    = require('../models/user');
const { protect, requireRole } = require('../middleware/auth.middleware');
const { ok, created, notFound, badRequest } = require('../utils/response');

const router = express.Router();
router.use(protect);

// Perfil propio
router.get('/profile', async (req, res) => {
  ok(res, { user: req.user });
});

// Actualizar perfil propio
router.put('/profile', async (req, res, next) => {
  try {
    const allowed = ['nombre', 'apellido', 'telefono', 'email', 'fotoUrl'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    return ok(res, { user }, 'Perfil actualizado');
  } catch (err) { next(err); }
});

// ── Rutas solo para admins ────────────────────────────────────────
router.use(requireRole('admin', 'superadmin'));

// Listar todos los usuarios
router.get('/', async (req, res, next) => {
  try {
    const { activo, rol, search } = req.query;
    const query = {};
    if (activo !== undefined) query.activo = activo === 'true';
    if (rol) query.rol = rol;
    if (search) {
      query.$or = [
        { nombre: new RegExp(search, 'i') },
        { apellido: new RegExp(search, 'i') },
        { cedula: new RegExp(search, 'i') },
        { noAfiliado: new RegExp(search, 'i') },
      ];
    }
    const users = await User.find(query).select('-pin').sort('apellido');
    return ok(res, { users, total: users.length });
  } catch (err) { next(err); }
});

// Crear nuevo usuario (admin registra un pensionado)
router.post('/', async (req, res, next) => {
  try {
    const user = await User.create(req.body);
    const userData = user.toObject();
    delete userData.pin;
    return created(res, { user: userData }, 'Usuario creado');
  } catch (err) { next(err); }
});

// Ver / editar usuario específico
router.get('/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-pin');
    if (!user) return notFound(res, 'Usuario no encontrado');
    return ok(res, { user });
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const allowed = ['nombre', 'apellido', 'telefono', 'email', 'activo',
                     'rango', 'condicion', 'noAfiliado', 'cuentaBanco', 'cuentaFinal4'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!user) return notFound(res, 'Usuario no encontrado');
    return ok(res, { user }, 'Usuario actualizado');
  } catch (err) { next(err); }
});

// Activar / desactivar cuenta
router.patch('/:id/toggle', requireRole('superadmin'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return notFound(res, 'Usuario no encontrado');
    user.activo = !user.activo;
    await user.save();
    return ok(res, { activo: user.activo }, `Cuenta ${user.activo ? 'activada' : 'desactivada'}`);
  } catch (err) { next(err); }
});

module.exports = router;
