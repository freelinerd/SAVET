require('dotenv').config({ path: process.env.SAVET_ENV_FILE });
const { readQaConfig, createQaAccess } = require('./src/config/qa');
const qaConfig = readQaConfig();
const qaAccess = qaConfig && createQaAccess(qaConfig.viewPassword);
const express   = require('express');
const http      = require('http');
const path      = require('path');
const jwt       = require('jsonwebtoken');
const { Server }   = require('socket.io');
const cors      = require('cors');
const helmet    = require('helmet');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');

const { connectDB, sequelize, hermandadSequelize, discountsSequelize } = require('./src/config/database');
const AdminUser = require('./src/models/AdminUser');
require('./src/models/AdminAuditLog');
require('./src/models/AppServiceSubscription');
require('./src/models/AppVerificationCode');
require('./src/models/MedicalRecord');
require('./src/models/MedicalEncounter');
const { PERMISOS } = require('./src/utils/permisos');
const { authRouter, requestRouter, categoryRouter, userRouter } = require('./src/routes/index');
const chatRouter = require('./src/routes/chat.routes');
const { emergenciasRouter, telemedicinaRouter } = require('./src/routes/nuevas.routes');
const adminRouter    = require('./src/routes/admin.routes');
const registroRouter = require('./src/routes/registro.routes');
const serviceStatusRouter = require('./src/routes/service-status.routes');
const medicalRouter = require('./src/routes/medical.routes');
const errorMiddleware = require('./src/middleware/error.middleware');
const { ensureAppSchema, verifyAppSchema } = require('./src/utils/ensureAppSchema');
const releaseTag = process.env.SAVET_RELEASE || '';

const app = express();
const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || '1', 10);
app.set('trust proxy', Number.isFinite(trustProxyHops) && trustProxyHops > 0 ? trustProxyHops : 1);
if (qaAccess) app.use(qaAccess.middleware);

//  WEBSOCKETS: Envolver Express en HTTP e iniciar Socket.io ──
const server = http.createServer(app);
const io = new Server(server, {
  ...(qaAccess ? { allowRequest: (req, done) => done(null, qaAccess.allows(req)) } : {}),
  cors: {
    origin: '*', // Ajusta según tus necesidades de CORS
    methods: ["GET", "POST"]
  }
});

// ── 🔴 WEBSOCKETS: Inyectar 'io' en cada petición para usarlo en las rutas ──
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ── 🔴 WEBSOCKETS: Escuchar cuando un Admin abre el panel ──
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Token requerido'));

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.tipo !== 'admin_panel') return next(new Error('Token admin invalido'));

    const admin = await AdminUser.findByPk(decoded.id);
    if (!admin || !admin.activo) return next(new Error('Admin no autorizado'));
    if (admin.debecambiarPassword) return next(new Error('Debe cambiar password'));

    socket.admin = admin.toPublic();
    socket.adminModel = admin;
    return next();
  } catch (err) {
    return next(new Error('Sesion admin invalida'));
  }
});

io.on('connection', (socket) => {
  const admin = socket.adminModel;
  socket.join(`admin:${admin.id}`);
  if (admin?.tienePermiso(PERMISOS.VER_EMERGENCIAS)) socket.join('emergencias');
  if (admin?.tienePermiso(PERMISOS.VER_TELEMEDICINA)) socket.join('telemedicina');
  if (admin?.tienePermiso(PERMISOS.VER_EXPEDIENTES_MEDICOS)) socket.join('expedientes_medicos');
  if (admin?.tienePermiso(PERMISOS.VER_SOLICITUDES)) {
    socket.join(
      admin.rol !== 'superadmin' && admin.departamento
        ? `solicitudes:${admin.departamento}`
        : 'solicitudes'
    );
  }
  if (admin?.tienePermiso(PERMISOS.VER_REGISTROS)) socket.join('registros');
  if (
    admin?.tienePermiso(PERMISOS.VER_MIEMBROS) ||
    admin?.tienePermiso(PERMISOS.GESTIONAR_ACCESOS) ||
    admin?.tienePermiso(PERMISOS.EDITAR_MIEMBROS)
  ) socket.join('usuarios_app');
  if (admin?.tienePermiso(PERMISOS.GESTIONAR_CATEGORIAS)) socket.join('categorias');
  if (
    admin?.tienePermiso(PERMISOS.VER_ADMINS) ||
    admin?.tienePermiso(PERMISOS.GESTIONAR_ADMINS) ||
    admin?.tienePermiso(PERMISOS.GESTIONAR_PERMISOS)
  ) socket.join('admins');

  console.log('[realtime] Administrador conectado al panel:', socket.id);
  socket.on('disconnect', () => {
    console.log('[realtime] Administrador desconectado:', socket.id);
  });
});

// ── Seguridad ─────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));

// ── CORS ──────────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    const allowed = process.env.CORS_ORIGINS?.split(',') || [];
    if (allowed.includes('*') || allowed.includes(origin)) return cb(null, true);
    if (process.env.NODE_ENV === 'development') return cb(null, true);
    cb(new Error('No permitido por CORS'));
  },
  credentials: true,
}));

app.use(express.json());
app.use(morgan('dev'));

// Acceso publico por Cloudflare Tunnel.
// PUBLIC_API_HOSTS expone la API para la app movil.
// PUBLIC_PANEL_HOSTS expone tambien el panel web y sus APIs administrativas.
// Si PUBLIC_PANEL_HOSTS no existe en el .env actual, se permite el panel en los
// mismos hosts de PUBLIC_API_HOSTS para mantener compatible el despliegue actual.
const parseHosts = (value = '') => value
  .split(',')
  .map(h => h.trim().toLowerCase())
  .filter(Boolean);

const publicApiHosts = parseHosts(process.env.PUBLIC_API_HOSTS || '');
const publicPanelHosts = parseHosts(
  Object.prototype.hasOwnProperty.call(process.env, 'PUBLIC_PANEL_HOSTS')
    ? process.env.PUBLIC_PANEL_HOSTS
    : process.env.PUBLIC_API_HOSTS || ''
);

const isMobilePublicApiPath = (pathName, method) => {
  if (!pathName.startsWith('/api/')) return false;
  if (pathName === '/api/health') return true;
  if (pathName.startsWith('/api/auth')) return true;
  if (pathName.startsWith('/api/requests')) return true;
  if (pathName.startsWith('/api/categories')) return true;
  if (pathName.startsWith('/api/users')) return true;
  if (pathName.startsWith('/api/chat')) return true;
  if (pathName.startsWith('/api/service-status')) return true;
  if (pathName.startsWith('/api/registro') && !pathName.startsWith('/api/registro/admin')) return true;
  if (pathName === '/api/emergencias' && method === 'POST') return true;
  if (pathName.startsWith('/api/telemedicina') && !pathName.startsWith('/api/telemedicina/admin')) return true;
  return false;
};

const isPanelPath = pathName =>
  pathName === '/' ||
  pathName === '/admin' ||
  pathName.startsWith('/admin/') ||
  pathName.startsWith('/assets/') ||
  pathName.startsWith('/socket.io') ||
  pathName === '/favicon.ico';

app.use((req, res, next) => {
  const host = req.hostname?.toLowerCase();
  if (!host) return next();

  const pathName = req.path.toLowerCase();
  const isPublicApiHost = publicApiHosts.includes(host);
  const isPublicPanelHost = publicPanelHosts.includes(host);

  if (!isPublicApiHost && !isPublicPanelHost) return next();

  if (isPublicPanelHost) {
    if (pathName === '/') return res.redirect(302, '/admin/');
    if (isPanelPath(pathName) || pathName.startsWith('/api/')) return next();
    return res.status(404).json({ ok: false, message: 'Ruta no disponible en acceso publico' });
  }

  if (isMobilePublicApiPath(pathName, req.method)) return next();

  return res.status(404).json({ ok: false, message: 'Ruta no disponible en acceso publico' });
});

app.use('/admin', express.static(path.join(__dirname, '../admin')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));
app.get('/', (_req, res) => res.redirect(302, '/admin/'));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SAVET API',
    ...(releaseTag ? { release: releaseTag } : {}),
    timestamp: new Date().toISOString(),
  });
});

// ── Rate Limiting ─────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  skip: (req) => req.method === 'POST' && req.path === '/emergencias',
});
app.use('/api/', limiter);

// ── Rutas App Móvil ───────────────────────────────────────────────
app.use('/api/auth',       authRouter);
app.use('/api/requests',   requestRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/users',      userRouter);
app.use('/api/chat', qaConfig
  ? (_req, res) => res.status(503).json({ ok: false, message: 'Chat externo desactivado en QA' })
  : chatRouter);
app.use('/api/emergencias',  emergenciasRouter);
app.use('/api/telemedicina', telemedicinaRouter);
app.use('/api/service-status', serviceStatusRouter);

// ── Rutas panel administrativo (HVP) ─────────────────────────────
app.use('/api/admin/medical', medicalRouter);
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
  try {
    const checkSchema = process.argv.includes('--check-schema');
    if (releaseTag || checkSchema) {
      if (!/^prod-v\d+\.\d+\.\d+$/.test(releaseTag) ||
          process.env.DEV_MODE !== 'false' || qaConfig || process.env.NODE_ENV !== 'production') {
        throw new Error('La actualizacion administrada requiere entorno de produccion y una version prod-vX.Y.Z');
      }
    }
    await connectDB();
    if (releaseTag) {
      await verifyAppSchema(sequelize);
      if (checkSchema) {
        await Promise.all([...new Set([sequelize, hermandadSequelize, discountsSequelize])].map(db => db.close()));
        return;
      }
    } else {
      await sequelize.sync({ alter: false, force: false });
      const addedColumns = await ensureAppSchema(sequelize);
      if (addedColumns.length) console.log(`Columnas App_* agregadas: ${addedColumns.join(', ')}`);
    }
    if (qaConfig) {
      const { bootstrapQa } = require('./src/utils/bootstrapQa');
      await bootstrapQa(sequelize, qaConfig);
    }
    console.log('Tablas App_* verificadas');

    const PORT = process.env.PORT || 3000;

    // ── 🔴 WEBSOCKETS: Cambiar app.listen por server.listen ──
    server.listen(PORT, () => {
      console.log(`\nHermandad API corriendo en puerto ${PORT}`);
      console.log('Rutas listas: /api/auth, /api/requests, /api/emergencias, etc.');
      console.log('WebSockets activos para tiempo real');
    });
  } catch (error) {
    console.error('Error al iniciar el servidor:', error);
    process.exit(1);
  }
};

start();
