const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');
const { ROLES, calcularPermisos } = require('../utils/permisos');

const legacyRoleFromDepartamento = (departamento) => {
  const map = {
    'Medico y Salud': 'coordinador_medico',
    'Médico y Salud': 'coordinador_medico',
    'Legal y Asesoria': 'coordinador_legal',
    'Legal y Asesoría': 'coordinador_legal',
    Administrativo: 'coordinador_administrativo',
    'Beneficios y Pagos': 'coordinador_beneficios',
  };
  return map[departamento] || 'soporte';
};

class AdminUser extends Model {
  async checkPassword(pwd) {
    return bcrypt.compare(pwd, this.passwordHash);
  }

  getPermisos() {
    const rol = this.rol === 'admin' ? legacyRoleFromDepartamento(this.departamento) : this.rol;
    return calcularPermisos(rol, this.permisosAgregados, this.permisosRemovidos);
  }

  tienePermiso(permiso) {
    return this.getPermisos().includes(permiso);
  }

  toPublic() {
    const rol = this.rol === 'admin' ? legacyRoleFromDepartamento(this.departamento) : this.rol;
    const rolInfo = ROLES[rol] || {};
    return {
      id:                  this.id,
      codigoHVP:           this.codigoHVP,
      nombre:              this.nombre,
      apellido:            this.apellido,
      email:               this.email,
      telefono:            this.telefono,
      rol,
      rolLabel:            rolInfo.label || this.rol,
      departamento:        this.departamento || rolInfo.departamento || null,
      permisosAgregados:   this.permisosAgregados,
      permisosRemovidos:   this.permisosRemovidos,
      permisosEfectivos:   this.getPermisos(),
      debecambiarPassword: this.debecambiarPassword,
      activo:              this.activo,
      ultimoAcceso:        this.ultimoAcceso,
    };
  }
}

AdminUser.init({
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

  rol: {
    type:         DataTypes.STRING(40),
    allowNull:    false,
    defaultValue: 'soporte',
    validate: {
      isIn: [Object.keys(ROLES)],
    },
  },

  departamento: { type: DataTypes.STRING(100) },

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
  sequelize,
  modelName:  'App_AdminUsers',
  tableName:  'App_AdminUsers',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

AdminUser.beforeCreate(async (record) => {
  record.passwordHash = await bcrypt.hash(record.passwordHash, 12);
});

AdminUser.beforeUpdate(async (record) => {
  if (record.changed('passwordHash')) {
    record.passwordHash = await bcrypt.hash(record.passwordHash, 12);
  }
});

module.exports = AdminUser;
