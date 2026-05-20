const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');
const { strip } = require('../utils/cedula');

const isBcryptHash = (value) =>
  typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);

/**
 * App_Auth — tabla NUESTRA en la DB de la Hermandad.
 * Guarda el PIN de acceso de cada miembro.
 * La cédula se guarda SIN guiones (00111709903) para coincidir con su DB.
 */
const AppAuth = sequelize.define('App_Auth', {
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },
  cedula: {
    type:      DataTypes.STRING(15),
    allowNull: false,
    unique:    true,
    // Normalizar antes de guardar — siempre sin guiones
    set(val) { this.setDataValue('cedula', strip(val)); },
  },
  pinHash: {
    type: DataTypes.STRING(60), allowNull: false, field: 'pin_hash',
  },
  rol: {
    type:         DataTypes.STRING(20),
    allowNull:    false,
    defaultValue: 'member',
    validate:     { isIn: [['member', 'admin', 'superadmin']] },
  },
  activo: {
    type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true,
  },
  ultimoAcceso: {
    type: DataTypes.DATE, field: 'ultimo_acceso',
  },
}, {
  tableName:  'App_Auth',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

// Hash del PIN antes de crear
AppAuth.beforeCreate(async (record) => {
  if (!isBcryptHash(record.pinHash)) {
    record.pinHash = await bcrypt.hash(record.pinHash, 12);
  }
});

// Hash del PIN si cambió en update
AppAuth.beforeUpdate(async (record) => {
  if (record.changed('pinHash') && !isBcryptHash(record.pinHash)) {
    record.pinHash = await bcrypt.hash(record.pinHash, 12);
  }
});

AppAuth.prototype.checkPin = async function (pin) {
  return bcrypt.compare(pin, this.pinHash);
};

module.exports = AppAuth;
