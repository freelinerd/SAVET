const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');
const { strip } = require('../utils/cedula');

const isBcryptHash = (value) =>
  typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);

class AppAuth extends Model {
  async checkPin(pin) {
    return bcrypt.compare(pin, this.pinHash);
  }
}

AppAuth.init({
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },
  cedula: {
    type:      DataTypes.STRING(15),
    allowNull: false,
    unique:    true,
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
  nombre: {
    type: DataTypes.STRING(150), allowNull: true,
  },
  apellido: {
    type: DataTypes.STRING(150), allowNull: true,
  },
  telefono: {
    type: DataTypes.STRING(50), allowNull: true,
  },
  telefono2: {
    type: DataTypes.STRING(50), allowNull: true, field: 'telefono_2',
  },
  email: {
    type: DataTypes.STRING(150), allowNull: true,
  },
  noAfiliado: {
    type: DataTypes.STRING(50), allowNull: true, field: 'no_afiliado',
  },
  rango: {
    type: DataTypes.STRING(100), allowNull: true,
  },
  institucionOrigen: {
    type: DataTypes.STRING(150), allowNull: true, field: 'institucion_origen',
  },
  pensionNumero: {
    type: DataTypes.STRING(50), allowNull: true, field: 'pension_numero',
  },
  codigoPension: {
    type: DataTypes.STRING(50), allowNull: true, field: 'codigo_pension',
  },
  fechaNacimiento: {
    type: DataTypes.DATEONLY, allowNull: true, field: 'fecha_nacimiento',
  },
  fechaIngreso: {
    type: DataTypes.DATEONLY, allowNull: true, field: 'fecha_ingreso',
  },
  origenRegistro: {
    type: DataTypes.STRING(30), allowNull: false, defaultValue: 'manual', field: 'origen_registro',
  },
  debeCambiarPin: {
    type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'debe_cambiar_pin',
  },
  intentosFallidos: {
    type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'intentos_fallidos',
  },
  bloqueadoHasta: {
    type: DataTypes.DATE, allowNull: true, field: 'bloqueado_hasta',
  },
}, {
  sequelize,
  modelName:  'App_Auth',
  tableName:  'App_Auth',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

AppAuth.beforeCreate(async (record) => {
  if (!isBcryptHash(record.pinHash)) {
    record.pinHash = await bcrypt.hash(record.pinHash, 12);
  }
});

AppAuth.beforeUpdate(async (record) => {
  if (record.changed('pinHash') && !isBcryptHash(record.pinHash)) {
    record.pinHash = await bcrypt.hash(record.pinHash, 12);
  }
});

module.exports = AppAuth;
