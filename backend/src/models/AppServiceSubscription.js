const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { strip } = require('../utils/cedula');

/**
 * App_ServiceSubscriptions
 *
 * Servicios adicionales consultables desde la app movil.
 * Sirve para plan funerario, seguros, cooperativas externas u otros servicios
 * que no vivan directamente en Cooperativa.Socio / Pensionado.SocioPensionado.
 */
const AppServiceSubscription = sequelize.define('App_ServiceSubscriptions', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  cedula: {
    type: DataTypes.STRING(15),
    allowNull: false,
    set(val) { this.setDataValue('cedula', strip(val)); },
  },
  tipoServicio: {
    type: DataTypes.STRING(80),
    allowNull: false,
    field: 'tipo_servicio',
  },
  nombreServicio: {
    type: DataTypes.STRING(120),
    allowNull: false,
    field: 'nombre_servicio',
  },
  estado: {
    type: DataTypes.STRING(40),
    allowNull: false,
    defaultValue: 'activo',
  },
  numeroReferencia: {
    type: DataTypes.STRING(80),
    field: 'numero_referencia',
  },
  fechaInscripcion: {
    type: DataTypes.DATEONLY,
    field: 'fecha_inscripcion',
  },
  fechaUltimoMovimiento: {
    type: DataTypes.DATE,
    field: 'fecha_ultimo_movimiento',
  },
  montoMensual: {
    type: DataTypes.DECIMAL(14, 2),
    field: 'monto_mensual',
  },
  balance: {
    type: DataTypes.DECIMAL(14, 2),
  },
  moneda: {
    type: DataTypes.STRING(10),
    defaultValue: 'DOP',
  },
  notas: {
    type: DataTypes.STRING(500),
  },
  detalles: {
    type: DataTypes.TEXT,
    get() {
      try { return JSON.parse(this.getDataValue('detalles') || '{}'); }
      catch (_) { return {}; }
    },
    set(val) {
      this.setDataValue('detalles', JSON.stringify(val || {}));
    },
  },
  visibleMobile: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'visible_mobile',
  },
}, {
  tableName: 'App_ServiceSubscriptions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['cedula'] },
    { fields: ['tipo_servicio'] },
    { fields: ['estado'] },
    { fields: ['visible_mobile'] },
  ],
});

module.exports = AppServiceSubscription;
