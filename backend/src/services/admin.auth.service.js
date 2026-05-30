const jwt       = require('jsonwebtoken');
const AdminUser = require('../models/AdminUser');
const { PERMISOS } = require('../utils/permisos');
const { normalizeCodigoHVP } = require('../utils/adminIdentity');

const generateAdminToken = (admin) => jwt.sign(
  {
    id:                  admin.id,
    codigoHVP:           admin.codigoHVP,
    rol:                 admin.rol,
    tipo:                'admin_panel',
    debecambiarPassword: admin.debecambiarPassword,
  },
  process.env.JWT_SECRET,
  { expiresIn: '8h' }
);

/**
 * Login del panel.
 * Si debecambiarPassword = true, devuelve un flag especial
 * para que el panel muestre la pantalla de cambio obligatorio.
 */
const loginAdmin = async (codigoHVP, password) => {
  const codigo = normalizeCodigoHVP(codigoHVP);
  if (!codigo?.startsWith('HVP') || codigo.length <= 3) {
    throw { statusCode: 401, message: 'Código HVP inválido' };
  }

  const admin = await AdminUser.findOne({ where: { codigoHVP: codigo } });
  if (!admin)        throw { statusCode: 401, message: 'Código o contraseña incorrectos' };
  if (!admin.activo) throw { statusCode: 401, message: 'Cuenta desactivada. Contacte al administrador.' };

  const passValida = await admin.checkPassword(password);
  if (!passValida)  throw { statusCode: 401, message: 'Código o contraseña incorrectos' };

  admin.ultimoAcceso = new Date();
  await admin.save();

  const token = generateAdminToken(admin);

  return {
    token,
    admin:               admin.toPublic(),
    debecambiarPassword: admin.debecambiarPassword,
    // Si debe cambiar la contraseña, el panel bloquea todo hasta que lo haga
  };
};

/**
 * Cambiar contraseña — obligatorio en el primer login.
 * Después de esto, debecambiarPassword = false.
 */
const cambiarPassword = async (adminId, passwordActual, nuevaPassword) => {
  const admin = await AdminUser.findByPk(adminId);
  if (!admin) throw { statusCode: 404, message: 'Admin no encontrado' };

  // Verificar contraseña actual
  const valida = await admin.checkPassword(passwordActual);
  if (!valida) throw { statusCode: 401, message: 'Contraseña actual incorrecta' };

  if (nuevaPassword.length < 8) {
    throw { statusCode: 400, message: 'La nueva contraseña debe tener al menos 8 caracteres' };
  }

  // Actualizar contraseña y marcar como cambiada
  admin.passwordHash          = nuevaPassword;
  admin.debecambiarPassword   = false;
  await admin.save();

  // Devolver nuevo token sin el flag de cambio obligatorio
  return {
    token: generateAdminToken(admin),
    admin: admin.toPublic(),
  };
};

const getAdminMe = async (id) => {
  const admin = await AdminUser.findByPk(id);
  if (!admin) throw { statusCode: 404, message: 'Admin no encontrado' };
  return admin.toPublic();
};

module.exports = { loginAdmin, cambiarPassword, getAdminMe };
