const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

/**
 * App_Categorias — tabla que NOSOTROS creamos en la DB de ellos.
 * Clasifica los tipos de servicio y mapea automáticamente al departamento.
 */
const Category = sequelize.define('App_Categorias', {
  id: {
    type:          DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey:    true,
  },

  nombre: {
    type:      DataTypes.STRING(100),
    allowNull: false,
    unique:    true,
  },

  icono: {
    type:         DataTypes.STRING(50),
    defaultValue: 'folder',
  },

  // Departamento que recibe automáticamente las solicitudes de esta categoría
  departamento: {
    type:      DataTypes.STRING(100),
    allowNull: false,
    validate:  {
      isIn: [[
        'Médico y Salud',
        'Legal y Asesoría',
        'Administrativo',
        'Beneficios y Pagos',
        'Soporte General',
      ]],
    },
  },

  descripcion: {
    type: DataTypes.STRING(255),
  },

  activo: {
    type:         DataTypes.BOOLEAN,
    defaultValue: true,
  },

  orden: {
    type:         DataTypes.INTEGER,
    defaultValue: 0,
  },

}, {
  tableName:  'App_Categorias',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

module.exports = Category;