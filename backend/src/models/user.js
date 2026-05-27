const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

class User extends Model {
  async checkPin(candidatePin) {
    return bcrypt.compare(candidatePin, this.pin);
  }
}

User.init({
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
      is: /^\d{3}-\d{7}-\d$/,
    },
  },
  pin: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  nombre:   { type: DataTypes.STRING, allowNull: false },
  apellido: { type: DataTypes.STRING, allowNull: false },
  telefono: { type: DataTypes.STRING(20) },
  email:    { type: DataTypes.STRING, validate: { isEmail: true } },
  fotoUrl:  { type: DataTypes.STRING(500) },

  rango:             { type: DataTypes.STRING(100) },
  institucionOrigen: { type: DataTypes.STRING(100) },
  institucionActual: { type: DataTypes.STRING(100) },
  noAfiliado:        { type: DataTypes.STRING(50), unique: true },
  condicion: {
    type: DataTypes.ENUM('Pensionado', 'Viuda', 'Dependiente', 'Activo'),
    defaultValue: 'Pensionado',
  },

  rol: {
    type: DataTypes.ENUM('member', 'admin', 'superadmin'),
    defaultValue: 'member',
  },
  activo: { type: DataTypes.BOOLEAN, defaultValue: true },

  cuentaBanco:  { type: DataTypes.STRING(100) },
  cuentaFinal4: { type: DataTypes.STRING(4) },
}, {
  sequelize,
  modelName: 'App_User',
  tableName: 'App_Users',
  hooks: {
    beforeCreate: async (user) => {
      if (user.pin) {
        user.pin = await bcrypt.hash(user.pin, 12);
      }
    },
    beforeUpdate: async (user) => {
      if (user.changed('pin')) {
        user.pin = await bcrypt.hash(user.pin, 12);
      }
    },
  },
});

module.exports = User;
