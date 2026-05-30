require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { connectDB } = require('../config/database');
const AdminUser = require('../models/AdminUser');
const { findAdminByCodigo, normalizeCodigoHVP } = require('./adminIdentity');

async function resetAdminPassword() {
  const temporaryPassword = String(process.env.ADMIN_PASSWORD || '');
  if (temporaryPassword.length < 8) {
    throw new Error('Configura ADMIN_PASSWORD en .env con al menos 8 caracteres');
  }

  await connectDB();

  let admin = await findAdminByCodigo('HVP-ADMIN');
  if (!admin) {
    admin = await AdminUser.create({
      codigoHVP: normalizeCodigoHVP('HVP-ADMIN'),
      nombre: 'Administrador',
      apellido: 'Maestro',
      email: 'admin@hermandad.gob.do',
      departamento: null,
      rol: 'superadmin',
      passwordHash: temporaryPassword,
      debecambiarPassword: true,
      activo: true,
    });
    console.log('\nCuenta HVP-ADMIN creada correctamente.');
  } else {
    admin.passwordHash = temporaryPassword;
    admin.debecambiarPassword = true;
    admin.activo = true;
    await admin.save();
    console.log('\nPassword temporal de HVP-ADMIN actualizado correctamente.');
  }

  console.log('Usa el valor ADMIN_PASSWORD del archivo .env para iniciar sesion.');
  console.log('El panel solicitara cambiarlo despues del acceso.\n');
  process.exit(0);
}

resetAdminPassword().catch(error => {
  console.error('\nNo se pudo restaurar HVP-ADMIN:', error.message);
  process.exit(1);
});
