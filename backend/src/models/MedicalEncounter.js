const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { strip } = require('../utils/cedula');
const MedicalRecord = require('./MedicalRecord');

/**
 * App_MedicalEncounters
 *
 * Append-only reports for in-person, telemedicine, follow-up and emergency
 * clinical care. Corrections should be documented in a later report.
 */
const MedicalEncounter = sequelize.define('App_MedicalEncounters', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  expedienteId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'expediente_id',
    references: { model: 'App_MedicalRecords', key: 'id' },
  },
  cedula: {
    type: DataTypes.STRING(15),
    allowNull: false,
    set(val) { this.setDataValue('cedula', strip(val)); },
  },
  tipoAtencion: {
    type: DataTypes.STRING(30),
    allowNull: false,
    defaultValue: 'presencial',
    field: 'tipo_atencion',
    validate: {
      isIn: [['presencial', 'telemedicina', 'seguimiento', 'emergencia']],
    },
  },
  telemedicinaId: {
    type: DataTypes.INTEGER,
    field: 'telemedicina_id',
  },
  fechaConsulta: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'fecha_consulta',
  },
  motivoConsulta: {
    type: DataTypes.TEXT,
    allowNull: false,
    field: 'motivo_consulta',
  },
  sintomas: {
    type: DataTypes.TEXT,
  },
  presionArterial: {
    type: DataTypes.STRING(30),
    field: 'presion_arterial',
  },
  temperatura: {
    type: DataTypes.DECIMAL(5, 2),
  },
  peso: {
    type: DataTypes.DECIMAL(6, 2),
  },
  estatura: {
    type: DataTypes.DECIMAL(5, 2),
  },
  frecuenciaCardiaca: {
    type: DataTypes.INTEGER,
    field: 'frecuencia_cardiaca',
  },
  saturacionOxigeno: {
    type: DataTypes.DECIMAL(5, 2),
    field: 'saturacion_oxigeno',
  },
  diagnostico: {
    type: DataTypes.TEXT,
  },
  tratamiento: {
    type: DataTypes.TEXT,
  },
  medicamentosIndicados: {
    type: DataTypes.TEXT,
    field: 'medicamentos_indicados',
  },
  recomendaciones: {
    type: DataTypes.TEXT,
  },
  referimiento: {
    type: DataTypes.TEXT,
  },
  fechaSeguimiento: {
    type: DataTypes.DATEONLY,
    field: 'fecha_seguimiento',
  },
  notas: {
    type: DataTypes.TEXT,
  },
  medicoNombre: {
    type: DataTypes.STRING(180),
    field: 'medico_nombre',
  },
  registradoPor: {
    type: DataTypes.STRING(30),
    allowNull: false,
    field: 'registrado_por',
  },
}, {
  tableName: 'App_MedicalEncounters',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['expediente_id'] },
    { fields: ['cedula'] },
    { fields: ['fecha_consulta'] },
    { fields: ['tipo_atencion'] },
  ],
});

MedicalRecord.hasMany(MedicalEncounter, { foreignKey: 'expedienteId', as: 'consultas' });
MedicalEncounter.belongsTo(MedicalRecord, { foreignKey: 'expedienteId', as: 'expediente' });

module.exports = MedicalEncounter;
