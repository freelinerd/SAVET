const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AdminAuditLog = sequelize.define('App_AdminAuditLogs', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  adminId: {
    type: DataTypes.INTEGER,
    field: 'admin_id',
  },
  codigoHVP: {
    type: DataTypes.STRING(30),
    field: 'codigo_hvp',
  },
  accion: {
    type: DataTypes.STRING(80),
    allowNull: false,
  },
  entidad: {
    type: DataTypes.STRING(80),
  },
  entidadId: {
    type: DataTypes.STRING(80),
    field: 'entidad_id',
  },
  descripcion: {
    type: DataTypes.STRING(500),
  },
  ip: {
    type: DataTypes.STRING(80),
  },
  userAgent: {
    type: DataTypes.STRING(500),
    field: 'user_agent',
  },
  metadata: {
    type: DataTypes.TEXT,
    defaultValue: '{}',
    get() {
      try { return JSON.parse(this.getDataValue('metadata') || '{}'); }
      catch { return {}; }
    },
    set(val) {
      this.setDataValue('metadata', JSON.stringify(val || {}));
    },
  },
}, {
  tableName: 'App_AdminAuditLogs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    { fields: ['codigo_hvp'] },
    { fields: ['accion'] },
    { fields: ['entidad'] },
    { fields: ['created_at'] },
  ],
});

module.exports = AdminAuditLog;
