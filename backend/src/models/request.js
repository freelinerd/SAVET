const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Category      = require('./category');

/**
 * App_Solicitudes — tabla que NOSOTROS creamos en la DB de ellos.
 * Guarda todas las solicitudes de servicio de los miembros.
 * El historial de cambios se guarda en App_Solicitudes_Historial.
 */
const Request = sequelize.define('App_Solicitudes', {
  id: {
    type:          DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey:    true,
  },

  // Cédula del miembro — se vincula con la tabla de pensionados
  cedulaUsuario: {
    type:      DataTypes.STRING(15),
    allowNull: false,
    field:     'cedula_usuario',
  },

  categoriaId: {
    type:      DataTypes.INTEGER,
    allowNull: false,
    field:     'categoria_id',
    references: { model: 'App_Categorias', key: 'id' },
  },

  descripcion: {
    type:      DataTypes.TEXT,
    allowNull: false,
  },

  // Asignado automáticamente desde la categoría al crear
  departamento: {
    type:      DataTypes.STRING(100),
    allowNull: false,
  },

  estado: {
    type:         DataTypes.STRING(20),
    allowNull:    false,
    defaultValue: 'pendiente',
    validate: {
      isIn: [['pendiente', 'en_proceso', 'completado', 'rechazado']],
    },
  },

  // Solo visible para administradores
  comentarioAdmin: {
    type:         DataTypes.TEXT,
    defaultValue: '',
    field:        'comentario_admin',
  },

  prioridad: {
    type:         DataTypes.STRING(20),
    defaultValue: 'normal',
    validate: {
      isIn: [['baja', 'normal', 'alta', 'urgente']],
    },
  },

  // Cédula del admin que atendió la solicitud
  atendidaPor: {
    type:  DataTypes.STRING(15),
    field: 'atendida_por',
  },

}, {
  tableName:  'App_Solicitudes',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
  indexes: [
    { fields: ['cedula_usuario'] },
    { fields: ['estado'] },
    { fields: ['departamento'] },
    { fields: ['created_at'] },
  ],
});

// Relación con categorías
Request.belongsTo(Category, { foreignKey: 'categoriaId', as: 'categoria' });
Category.hasMany(Request,   { foreignKey: 'categoriaId', as: 'solicitudes' });

module.exports = Request;
