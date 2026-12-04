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

// Columnas nuevas para App_Emergencias. 'tipo' guarda el tipo de
// emergencia elegido en el botón S.O.S. de la app (medica, policial,
// vial, violencia, funeraria). Se permite null a propósito: las
// alertas creadas antes de este cambio no tienen este dato, y el panel
// admin ya maneja ese caso mostrando "Sin especificar".
const emergenciaColumns = {
  tipo: { type: DataTypes.STRING(20), allowNull: true },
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
  const addedAuthColumns = await addColumnsIfMissing(sequelize, 'App_Auth', appAuthProfileColumns);
  const addedEmergenciaColumns = await addColumnsIfMissing(sequelize, 'App_Emergencias', emergenciaColumns);
  return [...addedAuthColumns, ...addedEmergenciaColumns];
}

async function verifyAppSchema(sequelize) {
  const query = sequelize.getQueryInterface();
  for (const model of Object.values(sequelize.models)) {
    const tableName = model.getTableName();
    const columns = await query.describeTable(tableName);
    const fields = Object.values(model.rawAttributes)
      .filter(attribute => attribute.type.key !== 'VIRTUAL')
      .map(attribute => attribute.field);
    const missing = fields.filter(field => !Object.hasOwn(columns, field));
    if (missing.length) throw new Error(`Faltan columnas en ${tableName}: ${missing.join(', ')}`);
  }
}

module.exports = { ensureAppSchema, verifyAppSchema, addColumnsIfMissing, appAuthProfileColumns, emergenciaColumns };
