const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Request       = require('./request');

/**
 * App_Solicitudes_Historial — auditoría completa de cambios de estado.
 * Cada vez que cambia el estado de una solicitud, se guarda un registro aquí.
 */
const RequestHistory = sequelize.define('App_Solicitudes_Historial', {
  id: {
    type:          DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey:    true,
  },

  solicitudId: {
    type:       DataTypes.INTEGER,
    allowNull:  false,
    field:      'solicitud_id',
    references: { model: 'App_Solicitudes', key: 'id' },
  },

  estado: {
    type:      DataTypes.STRING(20),
    allowNull: false,
  },

  comentario: {
    type: DataTypes.TEXT,
  },

  // Cédula de quien hizo el cambio (admin o sistema)
  cambiadoPor: {
    type:  DataTypes.STRING(15),
    field: 'cambiado_por',
  },

}, {
  tableName:  'App_Solicitudes_Historial',
  timestamps: true,
  updatedAt:  false,
  createdAt:  'created_at',
});

// Relación
Request.hasMany(RequestHistory,      { foreignKey: 'solicitudId', as: 'historial' });
RequestHistory.belongsTo(Request,    { foreignKey: 'solicitudId' });

module.exports = RequestHistory;
