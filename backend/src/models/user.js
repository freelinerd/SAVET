const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

const User = sequelize.define('App_User', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  cedula: {
    type: DataTypes.STRING(15),
    allowNull: false,
    unique: true,
    validate: {
      is: /^\d{3}-\d{7}-\d$/ // Validación del formato dominicano
    }
  },
  pin: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  nombre:    { type: DataTypes.STRING, allowNull: false },
  apellido:  { type: DataTypes.STRING, allowNull: false },
  telefono:  { type: DataTypes.STRING(20) },
  email:     { type: DataTypes.STRING, validate: { isEmail: true } },
  fotoUrl:   { type: DataTypes.STRING(500) },
  
  // Datos Militares / Policiales
  rango:             { type: DataTypes.STRING(100) },
  institucionOrigen: { type: DataTypes.STRING(100) },
  institucionActual: { type: DataTypes.STRING(100) },
  noAfiliado:        { type: DataTypes.STRING(50), unique: true },
  condicion: {
    type: DataTypes.ENUM('Pensionado', 'Viuda', 'Dependiente', 'Activo'),
    defaultValue: 'Pensionado'
  },
  
  // Sistema y Roles
  rol: {
    type: DataTypes.ENUM('member', 'admin', 'superadmin'),
    defaultValue: 'member'
  },
  activo: { type: DataTypes.BOOLEAN, defaultValue: true },
  
  // Info Bancaria
  cuentaBanco:  { type: DataTypes.STRING(100) },
  cuentaFinal4: { type: DataTypes.STRING(4) },
  
}, {
  tableName: 'App_Users',
  hooks: {
    // Hash del PIN antes de guardar
    beforeCreate: async (user) => {
      if (user.pin) {
        user.pin = await bcrypt.hash(user.pin, 12);
      }
    },
    beforeUpdate: async (user) => {
      if (user.changed('pin')) {
        user.pin = await bcrypt.hash(user.pin, 12);
      }
    }
  }
});

// Método para comparar PIN
User.prototype.checkPin = async function (candidatePin) {
  return await bcrypt.compare(candidatePin, this.pin);
};

module.exports = User;