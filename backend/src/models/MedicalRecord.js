const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { strip } = require('../utils/cedula');

/**
 * App_MedicalRecords
 *
 * Clinical summary for a Hermandad member. Detailed visits are append-only
 * records in App_MedicalEncounters.
 */
const MedicalRecord = sequelize.define('App_MedicalRecords', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  cedula: {
    type: DataTypes.STRING(15),
    allowNull: false,
    unique: true,
    set(val) { this.setDataValue('cedula', strip(val)); },
  },
  tipoSangre: {
    type: DataTypes.STRING(10),
    field: 'tipo_sangre',
  },
  alergias: {
    type: DataTypes.TEXT,
  },
  condicionesCronicas: {
    type: DataTypes.TEXT,
    field: 'condiciones_cronicas',
  },
  medicamentosActuales: {
    type: DataTypes.TEXT,
    field: 'medicamentos_actuales',
  },
  antecedentes: {
    type: DataTypes.TEXT,
  },
  contactoEmergencia: {
    type: DataTypes.STRING(180),
    field: 'contacto_emergencia',
  },
  telefonoEmergencia: {
    type: DataTypes.STRING(50),
    field: 'telefono_emergencia',
  },
  observaciones: {
    type: DataTypes.TEXT,
  },
  creadoPor: {
    type: DataTypes.STRING(30),
    field: 'creado_por',
  },
  actualizadoPor: {
    type: DataTypes.STRING(30),
    field: 'actualizado_por',
  },
}, {
  tableName: 'App_MedicalRecords',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['cedula'] },
    { fields: ['updated_at'] },
  ],
});

module.exports = MedicalRecord;
