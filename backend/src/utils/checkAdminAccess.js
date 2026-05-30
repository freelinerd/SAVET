require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { connectDB } = require('../config/database');
const { findAdminByCodigo } = require('./adminIdentity');

async function checkAdminAccess() {
  await connectDB();

  const admin = await findAdminByCodigo('HVP-ADMIN');
  if (!admin) {
    console.error('\nNo existe una cuenta HVP-ADMIN en la base SAVET.');
    console.error('Ejecuta: npm run seed');
    console.error('Si el problema persiste, ejecuta: npm run admin:reset\n');
    process.exit(1);
  }

  const configuredPassword = process.env.ADMIN_PASSWORD;
  const passwordMatches = configuredPassword
    ? await admin.checkPassword(configuredPassword)
    : false;

  console.log('\nDiagnostico de HVP-ADMIN');
  console.log(`  Codigo almacenado: ${admin.codigoHVP}`);
  console.log(`  Estado: ${admin.activo ? 'activo' : 'inactivo'}`);
  console.log(`  Cambio de password requerido: ${admin.debecambiarPassword ? 'si' : 'no'}`);
  console.log(`  ADMIN_PASSWORD configurado: ${configuredPassword ? 'si' : 'no'}`);
  console.log(`  ADMIN_PASSWORD coincide: ${passwordMatches ? 'si' : 'no'}`);

  if (!admin.activo || !passwordMatches) {
    console.log('\nPara restaurar el acceso con el ADMIN_PASSWORD actual:');
    console.log('  npm run admin:reset\n');
    process.exit(1);
  }

  console.log('\nLa cuenta administrativa esta lista para iniciar sesion.\n');
  process.exit(0);
}

checkAdminAccess().catch(error => {
  console.error('\nNo se pudo verificar HVP-ADMIN:', error.message);
  process.exit(1);
});
