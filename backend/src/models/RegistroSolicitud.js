const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

/**
 * App_RegistroSolicitudes
 *
 * Cuando un miembro se registra por primera vez en la app,
 * NO se le da acceso inmediato. Se crea un registro aquí
 * en estado 'pendiente' hasta que un admin lo apruebe.
 *
 * Al aprobar → se crea automáticamente en App_Auth.
 * Al rechazar → se guarda el motivo visible para el miembro.
 */
const RegistroSolicitud = sequelize.define('App_RegistroSolicitudes', {
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },

  // Cédula sin guiones — llave hacia Cooperativa.Socio
  cedula: {
    type:      DataTypes.STRING(15),
    allowNull: false,
    unique:    true,  // una sola solicitud pendiente por cédula
  },

  // PIN elegido por el miembro (hasheado)
  pinHash: {
    type:      DataTypes.STRING(60),
    allowNull: false,
    field:     'pin_hash',
  },

  // Estado del proceso
  estado: {
    type:         DataTypes.STRING(20),
    allowNull:    false,
    defaultValue: 'pendiente',
    validate:     { isIn: [['pendiente', 'aprobado', 'rechazado']] },
  },

  // Datos del miembro capturados al momento del registro
  // (snapshot para el admin, aunque los datos reales vienen de la DB de la Hermandad)
  nombreSnapshot:      { type: DataTypes.STRING(300), field: 'nombre_snapshot' },
  apellidoSnapshot:    { type: DataTypes.STRING(300), field: 'apellido_snapshot' },
  rangoSnapshot:       { type: DataTypes.STRING(100), field: 'rango_snapshot' },
  institucionSnapshot: { type: DataTypes.STRING(200), field: 'institucion_snapshot' },

  // Gestión de la solicitud
  revisadaPor:    { type: DataTypes.STRING(20),  field: 'revisada_por' },  // código HVP
  motivoRechazo:  { type: DataTypes.TEXT,         field: 'motivo_rechazo' },
  revisadaEn:     { type: DataTypes.DATE,         field: 'revisada_en' },

  // IP y dispositivo para auditoría
  ipSolicitud: { type: DataTypes.STRING(50), field: 'ip_solicitud' },

}, {
  tableName:  'App_RegistroSolicitudes',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

module.exports = RegistroSolicitud;
