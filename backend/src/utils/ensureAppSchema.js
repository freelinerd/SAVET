const { DataTypes } = require('sequelize');

const appAuthProfileColumns = {
  nombre: { type: DataTypes.STRING(150), allowNull: true },
  apellido: { type: DataTypes.STRING(150), allowNull: true },
  telefono: { type: DataTypes.STRING(50), allowNull: true },
  telefono_2: { type: DataTypes.STRING(50), allowNull: true },
  email: { type: DataTypes.STRING(150), allowNull: true },
  no_afiliado: { type: DataTypes.STRING(50), allowNull: true },
  rango: { type: DataTypes.STRING(100), allowNull: true },
  institucion_origen: { type: DataTypes.STRING(150), allowNull: true },
  pension_numero: { type: DataTypes.STRING(50), allowNull: true },
  codigo_pension: { type: DataTypes.STRING(50), allowNull: true },
  fecha_nacimiento: { type: DataTypes.DATEONLY, allowNull: true },
  fecha_ingreso: { type: DataTypes.DATEONLY, allowNull: true },
  origen_registro: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'manual' },
  debe_cambiar_pin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  intentos_fallidos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  bloqueado_hasta: { type: DataTypes.DATE, allowNull: true },
};

async function addColumnsIfMissing(sequelize, tableName, columnDefinitions) {
  const queryInterface = sequelize.getQueryInterface();
  let table;
  try {
    table = await queryInterface.describeTable(tableName);
  } catch {
    return [];
  }

  const existing = new Set(Object.keys(table));
  const added = [];
  for (const [column, definition] of Object.entries(columnDefinitions)) {
    if (!existing.has(column)) {
      await queryInterface.addColumn(tableName, column, definition);
      added.push(`${tableName}.${column}`);
    }
  }
  return added;
}

async function ensureAppSchema(sequelize) {
  return addColumnsIfMissing(sequelize, 'App_Auth', appAuthProfileColumns);
}

module.exports = { ensureAppSchema, addColumnsIfMissing, appAuthProfileColumns };
