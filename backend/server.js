require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');

const { connectDB, sequelize } = require('./src/config/database');
const { authRouter, requestRouter, categoryRouter, userRouter, chatRouter } =
  require('./src/routes/index');
const adminRouter    = require('./src/routes/admin.routes');
const registroRouter = require('./src/routes/registro.routes');
const errorMiddleware = require('./src/middleware/error.middleware');

const app = express();

// ── Seguridad ─────────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, cb) => {
    // Permite: sin origen (file://), desarrollo local, y orígenes del .env
    if (!origin) return cb(null, true);
    const allowed = process.env.CORS_ORIGINS?.split(',') || [];
    if (allowed.includes('*') || allowed.includes(origin)) return cb(null, true);
    if (process.env.NODE_ENV === 'development') return cb(null, true);
    cb(new Error('No permitido por CORS'));
  },
  credentials: true,
}));

// ── Rate limit global ─────────────────────────────────────────────
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { ok: false, message: 'Demasiadas solicitudes. Intente en un momento.' },
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

// ── Health check ──────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({
  ok: true, service: 'Hermandad API v2', timestamp: new Date().toISOString(),
}));

// ── Rutas app móvil ───────────────────────────────────────────────
app.use('/api/auth',       authRouter);
app.use('/api/requests',   requestRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/users',      userRouter);
app.use('/api/chat',       chatRouter);

// ── Rutas panel administrativo (HVP) ─────────────────────────────
// Todas bajo /api/admin/ — completamente separadas de la app móvil
app.use('/api/admin', adminRouter);

app.use('/api/registro', registroRouter);

// ── 404 ───────────────────────────────────────────────────────────
app.use('*', (req, res) =>
  res.status(404).json({ ok: false, message: `Ruta ${req.originalUrl} no encontrada` })
);

// ── Errores globales ──────────────────────────────────────────────
app.use(errorMiddleware);

// ── Arranque ──────────────────────────────────────────────────────
const start = async () => {
  await connectDB();
  await sequelize.sync({ alter: false, force: false });
  console.log('✅  Tablas App_* verificadas');

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`\n🛡  Hermandad API corriendo en puerto ${PORT}`);
    console.log(`📱  App móvil : /api/auth, /api/requests, /api/categories, /api/chat`);
    console.log(`🖥  Panel admin: /api/admin/auth/login  (código HVP-XXX)`);
    console.log(`🔗  Health    : http://localhost:${PORT}/health\n`);
  });
};

start().catch(err => {
  console.error('Error arrancando el servidor:', err);
  process.exit(1);
});