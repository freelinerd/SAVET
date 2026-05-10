// ── auth.routes.js ────────────────────────────────────────────────
const express = require('express');
const { body } = require('express-validator');
const { login, getMe } = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

router.post('/login',
  [
    body('cedula').matches(/^\d{3}-\d{7}-\d$/).withMessage('Formato de cédula inválido'),
    body('pin').isLength({ min: 4, max: 4 }).withMessage('El PIN debe tener 4 dígitos'),
  ],
  login
);

router.get('/me', protect, getMe);

module.exports = router;