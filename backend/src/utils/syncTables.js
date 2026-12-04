/**
 * Crea las tablas App_* en la base de datos.
 * NUNCA modifica las tablas existentes de la Hermandad.
 *
 * Uso: node src/utils/syncTables.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize, connectDB } = require('../config/database');
const { DataTypes } = require('sequelize');
const { ensureAppSchema } = require('./ensureAppSchema');

// Registrar todos los modelos
require('../models/AppAuth');
require('../models/user');
require('../models/AdminUser');   // ← nuevo
require('../models/AdminAuditLog');
require('../models/AppServiceSubscription');
require('../models/AppVerificationCode');
require('../models/category');
require('../models/request');
require('../models/RequestHistory');
require('../models/Emergencia');
require('../models/Telemedicina');
require('../models/MedicalRecord');
require('../models/MedicalEncounter');

async function syncTables() {
  await connectDB();
  console.log('\nVerificando tablas App_*...\n');

  // IMPORTANTE: las columnas nuevas se agregan ANTES de sequelize.sync().
  // sync() intenta crear los índices definidos en los modelos (por
  // ejemplo, el índice sobre "tipo" en Emergencia) sin importar el flag
  // alter:false — ese flag solo protege las columnas, no los índices.
  // Si la columna todavía no existe físicamente en la tabla, ese CREATE
  // INDEX falla y tumba el arranque. Por eso primero se garantizan las
  // columnas con ensureAdminUserColumns/ensureAppSchema, y solo después
  // se deja que sync() cree los índices que falten (para ese momento,
  // la columna ya existe y el índice se crea sin problema).
  await ensureAdminUserColumns();
  const addedAppColumns = await ensureAppSchema(sequelize);
  addedAppColumns.forEach(name => console.log(`    + columna agregada: ${name}`));

  await sequelize.sync({ alter: false, force: false });

  const IS_DEV = process.env.DEV_MODE === 'true';
  const tableQuery = IS_DEV
    ? `SELECT table_name AS "TABLE_NAME" FROM information_schema.tables
       WHERE table_name LIKE 'App_%' AND table_schema = 'public'
       ORDER BY table_name`
    : `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_NAME LIKE 'App_%' ORDER BY TABLE_NAME`;

  const [results] = await sequelize.query(tableQuery);

  console.log('✅  Tablas App_* creadas/verificadas:');
  results.forEach(r => console.log(`    - ${r.TABLE_NAME || r.table_name}`));
  console.log('\n✅  Las tablas de la Hermandad no fueron modificadas.\n');
  console.log('Próximo paso: npm run seed\n');
  process.exit(0);
}

async function ensureAdminUserColumns() {
  const queryInterface = sequelize.getQueryInterface();
  let table;
  try {
    table = await queryInterface.describeTable('App_AdminUsers');
  } catch {
    return;
  }

  const columns = new Set(Object.keys(table));
  const addIfMissing = async (name, definition) => {
    if (!columns.has(name)) {
      await queryInterface.addColumn('App_AdminUsers', name, definition);
      console.log(`    + columna agregada: App_AdminUsers.${name}`);
    }
  };

  await addIfMissing('permisos_agregados', {
    type: DataTypes.TEXT,
    allowNull: false,
    defaultValue: '[]',
  });
  await addIfMissing('permisos_removidos', {
    type: DataTypes.TEXT,
    allowNull: false,
    defaultValue: '[]',
  });
  await addIfMissing('debe_cambiar_password', {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  });
}

syncTables().catch(err => {
  console.error('❌  Error:', err.message);
  process.exit(1);
});
