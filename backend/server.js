require('dotenv').config();
const express   = require('express');
const http      = require('http');
const path      = require('path');
const jwt       = require('jsonwebtoken');
const { Server }   = require('socket.io');
const cors      = require('cors');
const helmet    = require('helmet');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');

const { connectDB, sequelize } = require('./src/config/database');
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
const { ensureAppSchema } = require('./src/utils/ensureAppSchema');

const app = express();
const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || '1', 10);
app.set('trust proxy', Number.isFinite(trustProxyHops) && trustProxyHops > 0 ? trustProxyHops : 1);

//  WEBSOCKETS: Envolver Express en HTTP e iniciar Socket.io ──
const server = http.createServer(app);
const io = new Server(server, {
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

// Acceso publico para la app movil:
// si Cloudflare Tunnel publica savet.veteranosrd.com contra este servidor,
// solo debe exponer rutas /api no administrativas. El panel queda interno.
const publicApiHosts = (process.env.PUBLIC_API_HOSTS || '')
  .split(',')
  .map(h => h.trim().toLowerCase())
  .filter(Boolean);

app.use((req, res, next) => {
  const host = req.hostname?.toLowerCase();
  if (!host || !publicApiHosts.includes(host)) return next();

  const pathName = req.path.toLowerCase();
  const isPublicApiPath = pathName.startsWith('/api/');
  const isBlockedPublicPath =
    pathName.startsWith('/api/admin') ||
    pathName.startsWith('/api/registro/admin') ||
    (pathName === '/api/emergencias' && req.method !== 'POST') ||
    pathName.startsWith('/api/emergencias/') ||
    pathName.startsWith('/api/telemedicina/admin') ||
    (req.method === 'PUT' && pathName.startsWith('/api/telemedicina/')) ||
    pathName.startsWith('/admin') ||
    pathName.startsWith('/assets') ||
    pathName.startsWith('/socket.io');

  if (!isPublicApiPath || isBlockedPublicPath) {
    return res.status(404).json({ ok: false, message: 'Ruta no disponible en acceso publico' });
  }

  return next();
});

app.use('/admin', express.static(path.join(__dirname, '../admin')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SAVET API',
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
app.use('/api/chat',       chatRouter);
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
    await connectDB();
    await sequelize.sync({ alter: false, force: false });
    const addedColumns = await ensureAppSchema(sequelize);
    if (addedColumns.length) console.log(`Columnas App_* agregadas: ${addedColumns.join(', ')}`);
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
