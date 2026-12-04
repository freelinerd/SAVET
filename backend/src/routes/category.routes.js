// ── category.routes.js ───────────────────────────────────────────
const express  = require('express');
const Category = require('../models/category');
const { protect, requireRole } = require('../middleware/auth.middleware');
const { ok } = require('../utils/response');

const router = express.Router();
router.use(protect);

// Listar categorías activas (usado por la app móvil al crear solicitud)
router.get('/', async (req, res, next) => {
  try {
    const cats = await Category.find({ activo: true }).sort('orden');
    return ok(res, { categories: cats });
  } catch (err) { next(err); }
});

// Crear categoría (solo superadmin)
router.post('/', requireRole('superadmin'), async (req, res, next) => {
  try {
    const cat = await Category.create(req.body);
    const { created } = require('../utils/response');
    return created(res, { category: cat });
  } catch (err) { next(err); }
});

module.exports = router;
