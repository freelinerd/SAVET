const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

/**
 * App_AdminUsers — usuarios exclusivos del panel administrativo.
 *
 * Roles del sistema:
 *   superadmin  → ve TODO, gestiona usuarios y categorías
 *   admin       → ve solicitudes de SU departamento asignado
 *   readonly    → solo lectura de su departamento
 *
 * Departamentos disponibles (igual que las categorías):
 *   null            → sin filtro (ve todo) — solo superadmin
 *   Médico y Salud
 *   Legal y Asesoría
 *   Administrativo
 *   Beneficios y Pagos
 *   Soporte General
 */
const AdminUser = sequelize.define('App_AdminUsers', {
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },

  codigoHVP: {
    type:      DataTypes.STRING(20),
    allowNull: false,
    unique:    true,
    field:     'codigo_hvp',
    validate: {
      is: { args: /^HVP-[A-Z0-9]+$/, msg: 'Formato: HVP-XXX (ej: HVP-001)' },
    },
    set(val) {
      this.setDataValue('codigoHVP', val?.toUpperCase().trim());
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
    type:         DataTypes.STRING(20),
    allowNull:    false,
    defaultValue: 'admin',
    validate:     { isIn: [['superadmin', 'admin', 'readonly']] },
  },

  /**
   * Departamento asignado — controla qué solicitudes puede ver.
   * NULL = sin restricción (solo para superadmin).
   * Debe coincidir exactamente con el campo 'departamento' de las categorías.
   */
  departamento: {
    type:     DataTypes.STRING(100),
    validate: {
      isValidDept(val) {
        if (val === null || val === undefined) return; // superadmin
        const validos = [
          'Médico y Salud',
          'Legal y Asesoría',
          'Administrativo',
          'Beneficios y Pagos',
          'Soporte General',
        ];
        if (!validos.includes(val)) {
          throw new Error(`Departamento inválido. Opciones: ${validos.join(', ')}`);
        }
      },
    },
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

AdminUser.beforeCreate(async (r) => {
  r.passwordHash = await bcrypt.hash(r.passwordHash, 12);
});

AdminUser.beforeUpdate(async (r) => {
  if (r.changed('passwordHash')) {
    r.passwordHash = await bcrypt.hash(r.passwordHash, 12);
  }
});

AdminUser.prototype.checkPassword = async function (pwd) {
  return bcrypt.compare(pwd, this.passwordHash);
};

AdminUser.prototype.toPublic = function () {
  return {
    id:           this.id,
    codigoHVP:    this.codigoHVP,
    nombre:       this.nombre,
    apellido:     this.apellido,
    email:        this.email,
    telefono:     this.telefono,
    rol:          this.rol,
    departamento: this.departamento,   // null = ve todo
    activo:       this.activo,
    ultimoAcceso: this.ultimoAcceso,
  };
};

/**
 * ¿Puede este admin ver solicitudes de este departamento?
 */
AdminUser.prototype.puedeVerDepartamento = function (depto) {
  if (this.rol === 'superadmin') return true;      // ve todo
  if (!this.departamento) return true;              // sin restricción
  return this.departamento === depto;               // solo su depto
};

module.exports = AdminUser;