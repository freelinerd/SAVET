/**
 * Verifica las conexiones y las tablas principales antes de arrancar.
 * Uso: npm run test:db
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const {
  hermandadSequelize,
  discountsSequelize,
  connectDB,
} = require('../config/database');
const { QueryTypes } = require('sequelize');

const IS_DEV = process.env.DEV_MODE === 'true';

async function countRows(connection, sql, label) {
  try {
    const [{ total }] = await connection.query(sql, { type: QueryTypes.SELECT });
    console.log(`OK   ${label.padEnd(32)} -> ${Number(total).toLocaleString()} registros`);
  } catch (err) {
    console.error(`FAIL ${label.padEnd(32)} -> ${err.message}`);
  }
}

async function test() {
  console.log('\nVerificando conexiones...');
  console.log(`Modo: ${IS_DEV ? 'PostgreSQL DEV' : 'SQL Server PROD'}\n`);

  await connectDB();
  console.log('');

  if (IS_DEV) {
    await countRows(
      hermandadSequelize,
      'SELECT COUNT(*) AS total FROM test_miembros',
      'test_miembros',
    );
    await countRows(
      hermandadSequelize,
      'SELECT COUNT(*) AS total FROM "App_Auth"',
      'App_Auth',
    );
  } else {
    await countRows(
      hermandadSequelize,
      'SELECT COUNT(*) AS total FROM [Cooperativa].[Socio]',
      'Cooperativa.Socio',
    );
    await countRows(
      hermandadSequelize,
      'SELECT COUNT(*) AS total FROM [Pensionado].[SocioPensionado]',
      'Pensionado.SocioPensionado',
    );

    try {
      const [{ total, ultimoPeriodo }] = await discountsSequelize.query(
        `SELECT COUNT_BIG(*) AS total, MAX([Periodo]) AS ultimoPeriodo
         FROM [dbo].[SocioDescuentoDetalle]`,
        { type: QueryTypes.SELECT },
      );
      console.log(`OK   ${'dbo.SocioDescuentoDetalle'.padEnd(32)} -> ${Number(total).toLocaleString()} registros; ultimo periodo ${ultimoPeriodo || '-'}`);
    } catch (err) {
      console.error(`FAIL ${'dbo.SocioDescuentoDetalle'.padEnd(32)} -> ${err.message}`);
    }
  }

  console.log('\nProximos pasos:');
  console.log('  npm run sync    -> crea tablas App_*');
  console.log('  npm run seed    -> carga datos iniciales');
  console.log('  npm run start   -> arranca el servidor\n');
  process.exit(0);
}

test().catch((err) => {
  console.error(`\nError: ${err.message}`);
  console.error('Verifica las variables de base de datos en .env\n');
  process.exit(1);
});
