const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

/**
 * App_Emergencias — alertas SOS del botón de pánico.
 * Cada vez que un miembro activa el botón, se crea un registro aquí.
 * El equipo logístico lo ve en el panel y registra la resolución.
 */
const Emergencia = sequelize.define('App_Emergencias', {
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },

  cedulaUsuario: {
    type:      DataTypes.STRING(15),
    allowNull: false,
    field:     'cedula_usuario',
  },

  // Tipo de emergencia elegido por el usuario en la app (botón S.O.S.).
  // Se permite null porque las alertas creadas antes de este cambio no
  // tienen este dato — el panel admin ya maneja ese caso mostrando
  // "Sin especificar".
  tipo: {
    type:     DataTypes.STRING(20),
    allowNull: true,
    validate: { isIn: [['medica', 'policial', 'vial', 'violencia', 'funeraria']] },
  },

  // Coordenadas GPS capturadas en el momento de la alerta
  latitud:  { type: DataTypes.DECIMAL(10, 7) },
  longitud: { type: DataTypes.DECIMAL(10, 7) },

  // URL de Google Maps con la ubicación exacta (generada en el backend)
  urlMapa: {
    type:  DataTypes.STRING(500),
    field: 'url_mapa',
  },

  estado: {
    type:         DataTypes.STRING(20),
    allowNull:    false,
    defaultValue: 'activa',
    validate:     { isIn: [['activa', 'en_atencion', 'resuelta', 'falsa_alarma']] },
  },

  // Notas del equipo logístico al resolver
  notasResolucion: {
    type:  DataTypes.TEXT,
    field: 'notas_resolucion',
  },

  atendidaPor:  { type: DataTypes.STRING(20), field: 'atendida_por' },
  resueltaEn:   { type: DataTypes.DATE,       field: 'resuelta_en' },

}, {
  tableName:  'App_Emergencias',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
  indexes: [
    { fields: ['cedula_usuario'] },
    { fields: ['estado'] },
    { fields: ['tipo'] },
    { fields: ['created_at'] },
  ],
});

module.exports = Emergencia;