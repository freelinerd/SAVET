const express    = require('express');
const rateLimit  = require('express-rate-limit');
const { body, validationResult } = require('express-validator');

const authService    = require('../services/auth.service');
const reqService     = require('../services/request.service');
const memberService  = require('../services/member.service');
const Category       = require('../models/category');
const AppAuth        = require('../models/AppAuth');
const { protect, requirePinChangeComplete } = require('../middleware/auth.middleware');
const R = require('../utils/response');
const { strip, format, isValid } = require('../utils/cedula');
const { emitAreaUpdate } = require('../utils/realtime');

const legacyMobileAdminDisabled = (_req, res) =>
  R.forbidden(res, 'Gestion administrativa disponible solo en el panel HVP');

// ================================================================
// AUTH
// ================================================================
const authRouter = express.Router();

authRouter.post('/login',
  [
    body('cedula').custom(v => {
      if (!isValid(v)) throw new Error('Formato de cédula inválido');
      return true;
    }),
    body('pin').notEmpty().withMessage('PIN requerido'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const result = await authService.login(req.body.cedula, req.body.pin);
      return R.ok(res, result, 'Inicio de sesión exitoso');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

authRouter.get('/me', protect, async (req, res, next) => {
  try {
    const session = await authService.renewSession(req.user.cedula);
    return R.ok(res, session);
  } catch (err) { next(err); }
});

authRouter.post('/cambiar-pin',
  protect,
  [
    body('pinActual').matches(/^\d{4}$/).withMessage('PIN temporal invalido'),
    body('nuevoPin').matches(/^\d{4}$/).withMessage('El nuevo PIN debe tener 4 numeros'),
    body('confirmarPin').custom((value, { req }) => {
      if (value !== req.body.nuevoPin) throw new Error('Los PIN no coinciden');
      return true;
    }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos invalidos', errors.array());
      const user = await authService.cambiarPin(
        req.user.cedula,
        req.body.pinActual,
        req.body.nuevoPin
      );
      return R.ok(res, { user }, 'PIN actualizado exitosamente');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

// ================================================================
// REQUESTS (SOLICITUDES)
// ================================================================
const requestRouter = express.Router();
requestRouter.use(protect);
requestRouter.use(requirePinChangeComplete);

requestRouter.get('/', async (req, res, next) => {
  try {
    const list = await reqService.getRequests({ ...req.user, rol: 'member' }, req.query);
    return R.ok(res, { requests: list, total: list.length });
  } catch (err) { next(err); }
});

requestRouter.get('/stats', legacyMobileAdminDisabled, async (req, res, next) => {
  try {
    return R.ok(res, await reqService.getStats());
  } catch (err) { next(err); }
});

requestRouter.get('/:id', async (req, res, next) => {
  try {
    const s = await reqService.getRequestById(req.params.id);
    // Miembro solo puede ver sus propias solicitudes
    if (s.cedulaUsuario !== req.user.cedula) {
      return R.forbidden(res);
    }
    return R.ok(res, { solicitud: s });
  } catch (err) {
    if (err.statusCode) return R.fail(res, err.message, err.statusCode);
    next(err);
  }
});

requestRouter.post('/',
  [
    body('categoriaId').custom(v => {
  const n = parseInt(v);
  if (isNaN(n) || n < 1) throw new Error('Categoría inválida');
  return true;
}),
    body('descripcion').isLength({ min: 10, max: 2000 }).withMessage('Descripción entre 10 y 2000 caracteres'),
  ],
  async (req, res, next) => {
    console.log('📦 Body recibido:', JSON.stringify(req.body));
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const s = await reqService.createRequest(req.user.cedula, req.body);
      const nombre = s.miembro ? `${s.miembro.nombre} ${s.miembro.apellido}` : req.user.cedula;
      const departamento = s.departamento || s.categoria?.departamento || 'General';
      emitAreaUpdate(req, 'solicitudes', 'solicitud_creada', {
        id: s.id,
        nombre,
        departamento,
      }, {
        tipo: 'info',
        titulo: 'Nueva solicitud',
        mensaje: `${nombre} envio una solicitud para ${departamento}`,
      }, [`solicitudes:${departamento}`]);
      return R.created(res, { solicitud: s }, 'Solicitud enviada exitosamente');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

requestRouter.put('/:id/status',
  legacyMobileAdminDisabled,
  [body('estado').isIn(['pendiente', 'en_proceso', 'completado', 'rechazado']).withMessage('Estado inválido')],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return R.badRequest(res, 'Datos inválidos', errors.array());

      const s = await reqService.updateStatus(req.params.id, req.user.cedula, req.body);
      return R.ok(res, { solicitud: s }, 'Estado actualizado');
    } catch (err) {
      if (err.statusCode) return R.fail(res, err.message, err.statusCode);
      next(err);
    }
  }
);

// ================================================================
// CATEGORIES
// ================================================================
const categoryRouter = express.Router();

categoryRouter.get('/', async (req, res, next) => {
  try {
    const cats = await Category.findAll({
      where: { activo: true }, order: [['orden', 'ASC']],
    });
    return R.ok(res, { categories: cats });
  } catch (err) { next(err); }
});

// ================================================================
// USERS — gestión de accesos (admins)
// ================================================================
const userRouter = express.Router();
userRouter.use(protect);

// Perfil propio
userRouter.get('/profile', async (req, res, next) => {
  try {
    const user = await authService.getMe(req.user.cedula);
    return R.ok(res, { user });
  } catch (err) { next(err); }
});

// Solo admins a partir de aquí
userRouter.use(legacyMobileAdminDisabled);

// Listar todos los accesos registrados
userRouter.get('/', async (req, res, next) => {
  try {
    const auths = await AppAuth.findAll({ order: [['cedula', 'ASC']] });
    // Enriquecer con datos de la Hermandad
    const users = await Promise.all(auths.map(async (a) => {
      const m = await memberService.findMemberByCedula(a.cedula);
      return {
        id:           a.id,
        cedula:       format(a.cedula),
        rol:          a.rol,
        activo:       a.activo,
        ultimoAcceso: a.ultimoAcceso,
        nombre:       m?.nombre   || '—',
        apellido:     m?.apellido || '—',
        telefono:     m?.telefono || null,
        enHermandad:  m !== null,
      };
    }));
    return R.ok(res, { users, total: users.length });
  } catch (err) { next(err); }
});

/**
 * Buscar miembro en la DB de la Hermandad ANTES de registrarle acceso.
 * El panel admin usa esto para verificar que la cédula existe.
 * GET /api/users/search?q=00111709903
 */
userRouter.get('/search', async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 3) return R.badRequest(res, 'Escriba al menos 3 caracteres');

    const members = await memberService.searchMembers(q);
    return R.ok(res, { members, total: members.length });
  } catch (err) { next(err); }
});

// Registrar acceso a un miembro (cédula debe existir en Cooperativa.Socio)
userRouter.post('/', async (req, res, next) => {
  try {
    const { cedula, pin, rol } = req.body;
    if (!cedula || !pin) return R.badRequest(res, 'Cédula y PIN son requeridos');
    if (!isValid(cedula)) return R.badRequest(res, 'Formato de cédula inválido');

    // Verificar que la cédula exista en la DB de la Hermandad
    const existe = await memberService.memberExists(cedula);
    if (!existe) return R.badRequest(res,
      'La cédula no existe en el registro de miembros de la Hermandad. Verifique el número.');

    // Verificar que no tenga acceso ya registrado
    const yaExiste = await AppAuth.findOne({ where: { cedula: strip(cedula) } });
    if (yaExiste) return R.badRequest(res, 'Esta cédula ya tiene acceso registrado');

    if (rol && rol !== 'member') return R.badRequest(res, 'Rol de app invalido');
    const auth = await AppAuth.create({
      cedula,
      pinHash: pin,
      rol: 'member',
      debeCambiarPin: true,
    });
    const miembro = await memberService.findMemberByCedula(cedula);

    return R.created(res, {
      cedula:   format(auth.cedula),
      rol:      auth.rol,
      nombre:   miembro?.nombre || '—',
      apellido: miembro?.apellido || '—',
    }, 'Acceso registrado exitosamente');
  } catch (err) { next(err); }
});

// Activar / desactivar cuenta
userRouter.patch('/:cedula/toggle', async (req, res, next) => {
  try {
    const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
    if (!auth) return R.notFound(res, 'Usuario no encontrado');
    auth.activo = !auth.activo;
    await auth.save();
    return R.ok(res, { activo: auth.activo },
      `Cuenta ${auth.activo ? 'activada' : 'desactivada'}`);
  } catch (err) { next(err); }
});

// Resetear PIN
userRouter.patch('/:cedula/reset-pin', async (req, res, next) => {
  try {
    const { nuevoPin } = req.body;
    if (!nuevoPin) return R.badRequest(res, 'Nuevo PIN requerido');

    const auth = await AppAuth.findOne({ where: { cedula: strip(req.params.cedula) } });
    if (!auth) return R.notFound(res, 'Usuario no encontrado');

    auth.pinHash = nuevoPin; // el hook beforeUpdate lo hashea
    auth.debeCambiarPin = true;
    auth.intentosFallidos = 0;
    auth.bloqueadoHasta = null;
    await auth.save();
    return R.ok(res, null, 'PIN actualizado exitosamente');
  } catch (err) { next(err); }
});

// ================================================================
// CHAT (Asistente IA)
// ================================================================
const chatRouter = express.Router();
chatRouter.use(protect);
chatRouter.use(requirePinChangeComplete);
chatRouter.use(rateLimit({
  windowMs: 60 * 1000, max: 20,
  keyGenerator: (req) => req.user?.cedula || req.ip,
  message: { ok: false, message: 'Demasiados mensajes. Espere un momento.' },
}));

const SYSTEM_PROMPT = `
Eres el Asistente Virtual oficial de la Hermandad de Veteranos Pensionados
de las Fuerzas Armadas y la Policía Nacional de la República Dominicana.

INFORMACIÓN CLAVE:
- Pagos entre los días 18 y 25 de cada mes. Si cae feriado, el siguiente día laborable.
- Préstamos: cédula + carnet de pensionado + formulario en oficina.
- Seguro SENASA: solicitarlo en la app o en las oficinas.
- Teléfonos: (809) 682-8266 y (809) 688-6461.
- Dirección: Av. John F. Kennedy esq. Leopoldo Navarro, Santo Domingo.
- Horario: lunes a viernes 8:00 a.m. a 4:00 p.m.
- WhatsApp: (809) 682-8266.

INSTRUCCIONES:
- Responde siempre en español dominicano.
- Oraciones cortas, sin tecnicismos. Tono cálido y respetuoso.
- Máximo 3 párrafos por respuesta.
- Si no sabes algo con certeza, di: "Llame al (809) 682-8266."
- Nunca inventes montos, fechas o datos específicos de pagos.
`.trim();

chatRouter.post('/', async (req, res, next) => {
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || !messages.length) {
      return R.fail(res, 'Mensajes requeridos', 400);
    }
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type':      'application/json',
        'anthropic-version': '2023-06-01',
        'x-api-key':         process.env.ANTHROPIC_API_KEY,
      },
      body: JSON.stringify({
        model:      'claude-haiku-4-5-20251001',
        max_tokens: 500,
        system:     SYSTEM_PROMPT,
        messages:   messages.slice(-10),
      }),
    });
    if (!response.ok) return R.fail(res,
      'Asistente no disponible. Llame al (809) 682-8266.', 503);

    const data = await response.json();
    return R.ok(res, { reply: data.content?.[0]?.text || '' });
  } catch (err) { next(err); }
});

module.exports = { authRouter, requestRouter, categoryRouter, userRouter, chatRouter };
