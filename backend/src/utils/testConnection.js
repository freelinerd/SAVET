/**
 * Verifica la conexión y las tablas antes de arrancar.
 * Uso: node src/utils/testConnection.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize, hermandadSequelize, connectDB } = require('../config/database');
const { QueryTypes } = require('sequelize');

const IS_DEV = process.env.DEV_MODE === 'true';

async function test() {
  console.log(`\n🔍  Verificando conexión...`);
  console.log(`    Modo: ${IS_DEV ? 'PostgreSQL (Neon) — DEV' : 'SQL Server (Hermandad) — PROD'}\n`);

  await connectDB();
  console.log('');

  if (IS_DEV) {
    // Verificar PostgreSQL
    try {
      const [{ total }] = await hermandadSequelize.query(
        `SELECT COUNT(*) AS total FROM test_miembros`,
        { type: QueryTypes.SELECT }
      );
      console.log(`✅  test_miembros        → ${total} miembros de prueba`);
    } catch {
      console.log(`⚠️   test_miembros        → No existe aún. Corre: npm run seed`);
    }

    try {
      const [{ total }] = await hermandadSequelize.query(
        `SELECT COUNT(*) AS total FROM "App_Auth"`,
        { type: QueryTypes.SELECT }
      );
      console.log(`✅  App_Auth             → ${total} usuarios con acceso`);
    } catch {
      console.log(`⚠️   App_Auth             → No existe aún. Corre: npm run sync && npm run seed`);
    }

  } else {
    // Verificar SQL Server
    try {
      const [{ total }] = await hermandadSequelize.query(
        `SELECT COUNT(*) AS total FROM [Cooperativa].[Socio]`,
        { type: QueryTypes.SELECT }
      );
      console.log(`✅  Cooperativa.Socio           → ${Number(total).toLocaleString()} registros`);
    } catch (e) {
      console.error(`❌  Cooperativa.Socio           → ${e.message}`);
    }

    try {
      const [{ total }] = await hermandadSequelize.query(
        `SELECT COUNT(*) AS total FROM [Pensionado].[SocioPensionado]`,
        { type: QueryTypes.SELECT }
      );
      console.log(`✅  Pensionado.SocioPensionado   → ${Number(total).toLocaleString()} registros`);
    } catch (e) {
      console.error(`❌  Pensionado.SocioPensionado  → ${e.message}`);
    }
  }

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Próximos pasos:');
  console.log('  npm run sync    → crea tablas App_*');
  console.log('  npm run seed    → carga datos iniciales');
  console.log('  npm run dev     → arranca el servidor');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  process.exit(0);
}

test().catch(err => {
  console.error('\n❌  Error:', err.message);
  console.error('\n    Verifica las variables de base de datos en .env\n');
  process.exit(1);
});
