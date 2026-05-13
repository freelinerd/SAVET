const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Telemedicina = sequelize.define('App_Telemedicina', {
  id: {
    type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true,
  },

  cedulaUsuario: {
    type: DataTypes.STRING(15), allowNull: false, field: 'cedula_usuario',
  },

  tipoConsulta: {
    type:     DataTypes.STRING(50),
    allowNull: false,
    field:    'tipo_consulta',
    validate: { isIn: [['Videollamada', 'Llamada telefónica', 'Consulta presencial']] },
  },

  descripcion:   { type: DataTypes.TEXT,        allowNull: false },
  fechaDeseada:  { type: DataTypes.DATEONLY,     allowNull: false, field: 'fecha_deseada' },
  fechaConfirmada: { type: DataTypes.DATE,       field: 'fecha_confirmada' },
  horaConfirmada:  { type: DataTypes.STRING(10), field: 'hora_confirmada' },

  estado: {
    type:         DataTypes.STRING(20),
    allowNull:    false,
    defaultValue: 'pendiente',
    validate:     { isIn: [['pendiente', 'confirmada', 'completada', 'cancelada']] },
  },

  // Médico o especialista asignado
  medicoAsignado:  { type: DataTypes.STRING(150), field: 'medico_asignado' },
  notasMedico:     { type: DataTypes.TEXT,        field: 'notas_medico' },
  atendidaPor:     { type: DataTypes.STRING(20),  field: 'atendida_por' }, // HVP code

  // Link de videollamada si aplica
  linkConsulta:    { type: DataTypes.STRING(500), field: 'link_consulta' },

}, {
  tableName:  'App_Telemedicina',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  'updated_at',
});

module.exports = Telemedicina;
