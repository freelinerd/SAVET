const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');
const { ROLES, calcularPermisos } = require('../utils/permisos');

const AdminUser = sequelize.define('App_AdminUsers', {
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },

  codigoHVP: {
    type:      DataTypes.STRING(20),
    allowNull: false,
    unique:    true,
    field:     'codigo_hvp',
    validate:  { is: { args: /^HVP-?[A-Z0-9]+$/, msg: 'Formato: HVPXXX o HVP-XXX' } },
    set(val) {
      const clean = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      this.setDataValue('codigoHVP', clean.startsWith('HVP') ? clean : `HVP${clean}`);
    },
  },

  nombre:   { type: DataTypes.STRING(100), allowNull: false },
  apellido: { type: DataTypes.STRING(100), allowNull: false },
  email:    { type: DataTypes.STRING(150) },
  telefono: { type: DataTypes.STRING(30) },

  passwordHash: {
    type: DataTypes.STRING(60), allowNull: false, field: 'password_hash',
  },

  // Rol predefinido — define los permisos base
  rol: {
    type:         DataTypes.STRING(40),
    allowNull:    false,
    defaultValue: 'soporte',
    validate: {
      isIn: [Object.keys(ROLES)],
    },
  },

  // Departamento filtrado (viene del rol pero puede sobreescribirse)
  departamento: { type: DataTypes.STRING(100) },

  // ── Overrides individuales de permisos ────────────────────────
  // Permisos extra sobre el rol base (JSON array)
  permisosAgregados: {
    type:         DataTypes.TEXT,
    defaultValue: '[]',
    field:        'permisos_agregados',
    get() {
      try { return JSON.parse(this.getDataValue('permisosAgregados') || '[]'); }
      catch { return []; }
    },
    set(val) {
      this.setDataValue('permisosAgregados', JSON.stringify(val || []));
    },
  },

  // Permisos removidos del rol base (JSON array)
  permisosRemovidos: {
    type:         DataTypes.TEXT,
    defaultValue: '[]',
    field:        'permisos_removidos',
    get() {
      try { return JSON.parse(this.getDataValue('permisosRemovidos') || '[]'); }
      catch { return []; }
    },
    set(val) {
      this.setDataValue('permisosRemovidos', JSON.stringify(val || []));
    },
  },

  // ── Contraseña temporal ───────────────────────────────────────
  // true = el admin debe cambiar su contraseña en el próximo login
  debecambiarPassword: {
    type:         DataTypes.BOOLEAN,
    defaultValue: true,
    field:        'debe_cambiar_password',
  },

  activo: {
    type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true,
  },

  ultimoAcceso: {
    type: DataTypes.DATE, field: 'ultimo_acceso',
  },

}, {
  tableName:  'App_AdminUsers',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

// ── Hooks ─────────────────────────────────────────────────────────
AdminUser.beforeCreate(async (r) => {
  r.passwordHash = await bcrypt.hash(r.passwordHash, 12);
});
AdminUser.beforeUpdate(async (r) => {
  if (r.changed('passwordHash')) {
    r.passwordHash = await bcrypt.hash(r.passwordHash, 12);
  }
});

// ── Métodos ───────────────────────────────────────────────────────
AdminUser.prototype.checkPassword = async function (pwd) {
  return bcrypt.compare(pwd, this.passwordHash);
};

const legacyRoleFromDepartamento = (departamento) => {
  const map = {
    'MÃ©dico y Salud': 'coordinador_medico',
    'Legal y AsesorÃ­a': 'coordinador_legal',
    Administrativo: 'coordinador_administrativo',
    'Beneficios y Pagos': 'coordinador_beneficios',
  };
  return map[departamento] || 'soporte';
};

// Permisos efectivos = rol base + agregados - removidos
AdminUser.prototype.getPermisos = function () {
  const rol = this.rol === 'admin' ? legacyRoleFromDepartamento(this.departamento) : this.rol;
  return calcularPermisos(rol, this.permisosAgregados, this.permisosRemovidos);
};

AdminUser.prototype.tienePermiso = function (permiso) {
  return this.getPermisos().includes(permiso);
};

AdminUser.prototype.toPublic = function () {
  const rol = this.rol === 'admin' ? legacyRoleFromDepartamento(this.departamento) : this.rol;
  const rolInfo = ROLES[rol] || {};
  return {
    id:                   this.id,
    codigoHVP:            this.codigoHVP,
    nombre:               this.nombre,
    apellido:             this.apellido,
    email:                this.email,
    telefono:             this.telefono,
    rol,
    rolLabel:             rolInfo.label || this.rol,
    departamento:         this.departamento || rolInfo.departamento || null,
    permisosAgregados:    this.permisosAgregados,
    permisosRemovidos:    this.permisosRemovidos,
    permisosEfectivos:    this.getPermisos(),
    debecambiarPassword:  this.debecambiarPassword,
    activo:               this.activo,
    ultimoAcceso:         this.ultimoAcceso,
  };
};

module.exports = AdminUser;
