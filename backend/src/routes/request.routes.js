const express = require('express');
const { body } = require('express-validator');
const { getRequests, createRequest, updateStatus, getStats } = require('../controllers/request.controller');
const { protect, requireRole } = require('../middleware/auth.middleware');

const router = express.Router();

// Todas las rutas requieren autenticación
router.use(protect);

// GET /api/requests — miembro ve las suyas, admin ve todas
router.get('/', getRequests);

// GET /api/requests/stats — solo admins
router.get('/stats', requireRole('admin', 'superadmin'), getStats);

// POST /api/requests — cualquier miembro puede crear
router.post('/',
  [
    // 👉 CAMBIO: 'categoriaId' y usamos .isInt()
    body('categoriaId').isInt().withMessage('Categoría inválida'),
    body('descripcion').isLength({ min: 10, max: 2000 }).withMessage('Descripción debe tener entre 10 y 2000 caracteres'),
  ],
  createRequest
);

// PUT /api/requests/:id/status — solo admins pueden cambiar estado
router.put('/:id/status',
  requireRole('admin', 'superadmin'),
  [
    body('estado').isIn(['pendiente', 'en_proceso', 'completado', 'rechazado']).withMessage('Estado inválido'),
  ],
  updateStatus
);

module.exports = router;