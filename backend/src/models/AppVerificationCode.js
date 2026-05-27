const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');
const { strip } = require('../utils/cedula');

class AppVerificationCode extends Model {
  async checkCode(codigo) {
    return bcrypt.compare(codigo, this.codigoHash);
  }
}

AppVerificationCode.init({
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  cedula: {
    type: DataTypes.STRING(15),
    allowNull: false,
    set(val) {
      this.setDataValue('cedula', strip(val));
    },
  },
  telefono: {
    type: DataTypes.STRING(25),
    allowNull: false,
  },
  codigoHash: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'codigo_hash',
  },
  proposito: {
    type: DataTypes.STRING(30),
    allowNull: false,
    defaultValue: 'registro_app',
  },
  intentos: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  expiraEn: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'expira_en',
  },
  usadoEn: {
    type: DataTypes.DATE,
    field: 'usado_en',
  },
  ipSolicitud: {
    type: DataTypes.STRING(50),
    field: 'ip_solicitud',
  },
}, {
  sequelize,
  modelName: 'App_VerificationCodes',
  tableName: 'App_VerificationCodes',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['cedula'] },
    { fields: ['expira_en'] },
  ],
});

AppVerificationCode.beforeCreate(async (record) => {
  record.codigoHash = await bcrypt.hash(record.codigoHash, 12);
});

module.exports = AppVerificationCode;
