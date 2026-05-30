require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize, connectDB } = require('../config/database');
const { QueryTypes } = require('sequelize');
const Category  = require('../models/Category');
const AppAuth   = require('../models/AppAuth');
const AdminUser = require('../models/AdminUser');
require('../models/AdminAuditLog');
require('../models/AppServiceSubscription');
require('../models/Request');
require('../models/RequestHistory');
require('../models/MedicalRecord');
require('../models/MedicalEncounter');
const { strip, format } = require('./cedula');

const IS_DEV = process.env.DEV_MODE === 'true';

const CATEGORIES = [
  { nombre: 'Salud y medicinas',          icono: 'medical_services',  departamento: 'Médico y Salud',     orden: 1 },
  { nombre: 'Atención a discapacitados',  icono: 'health_and_safety', departamento: 'Médico y Salud',     orden: 2 },
  { nombre: 'Asistencia Jurídica',        icono: 'gavel',             departamento: 'Legal y Asesoría',   orden: 3 },
  { nombre: 'Apoyo económico',            icono: 'account_balance',   departamento: 'Beneficios y Pagos', orden: 4 },
  { nombre: 'Bienestar y calidad de vida',icono: 'mood',              departamento: 'Soporte General',    orden: 5 },
];

const TEST_MIEMBROS = [
  {
    cedula: '00111709903', noAfiliado: 'HER-2024-00001',
    nombre: 'ANTONIO',    apellido: 'DE LA CRUZ',
    telefono: '8095550001', email: 'antonio@test.com',
    pensionNumero: 'P-001', codigoPension: 'COD-001',
    cuentaTransferencia: '****1234', rango: 'Mayor General (R)',
    institucion: 'Ejército de Rep. Dom.',
  },
  {
    cedula: '00300656303', noAfiliado: 'HER-2024-00002',
    nombre: 'EURIPIDES',  apellido: 'CANDELARIO SORIANO',
    telefono: '8095550002', email: 'euripides@test.com',
    pensionNumero: 'P-002', codigoPension: 'COD-002',
    cuentaTransferencia: '****5678', rango: 'Coronel (R)',
    institucion: 'Policía Nacional',
  },
  {
    cedula: '03103615229', noAfiliado: 'HER-2024-00003',
    nombre: 'JOSE OVIDIO', apellido: 'RODRIGUEZ',
    telefono: '8095550003', email: 'joseovidio@test.com',
    pensionNumero: 'P-003', codigoPension: 'COD-003',
    cuentaTransferencia: '****9012', rango: 'Teniente Coronel (R)',
    institucion: 'Fuerza Aérea Dom.',
  },
];

const TEST_APP_USERS = [
  { cedula: '00111709903', pin: '1234', rol: 'member' },
  { cedula: '00300656303', pin: '1234', rol: 'member' },
  { cedula: '03103615229', pin: '1234', rol: 'member' },
];

/**
 * Administradores del panel — un HVP por departamento.
 * HVP-ADMIN es el maestro con acceso total (departamento null = ve todo).
 */
const HVP_ADMINS = [
  {
    codigoHVP:    'HVP-ADMIN',
    nombre:       'Administrador',
    apellido:     'Maestro',
    email:        'admin@hermandad.gob.do',
    departamento: null,                    // null = ve TODAS las solicitudes
    rol:          'superadmin',
    passwordHash: process.env.ADMIN_PASSWORD || 'Hermandad2024!',
    debecambiarPassword: false,
  },
  {
    codigoHVP:    'HVP-MED',
    nombre:       'Oficial',
    apellido:     'Médico',
    email:        'medico@hermandad.gob.do',
    departamento: 'Médico y Salud',        // solo ve solicitudes médicas
    rol:          'coordinador_medico',
    passwordHash: 'Medico2024!',
    debecambiarPassword: true,
  },
  {
    codigoHVP:    'HVP-LEG',
    nombre:       'Oficial',
    apellido:     'Legal',
    email:        'legal@hermandad.gob.do',
    departamento: 'Legal y Asesoría',
    rol:          'coordinador_legal',
    passwordHash: 'Legal2024!',
    debecambiarPassword: true,
  },
  {
    codigoHVP:    'HVP-ADM',
    nombre:       'Oficial',
    apellido:     'Administrativo',
    email:        'admin.depto@hermandad.gob.do',
    departamento: 'Administrativo',
    rol:          'coordinador_administrativo',
    passwordHash: 'Admin2024!',
    debecambiarPassword: true,
  },
  {
    codigoHVP:    'HVP-BEN',
    nombre:       'Oficial',
    apellido:     'Beneficios',
    email:        'beneficios@hermandad.gob.do',
    departamento: 'Beneficios y Pagos',
    rol:          'coordinador_beneficios',
    passwordHash: 'Beneficios2024!',
    debecambiarPassword: true,
  },
];

const getProductionAdmins = () => {
  const temporaryPassword = String(process.env.ADMIN_PASSWORD || '').trim();
  const unsafePasswords = new Set([
    '',
    'CHANGE_THIS_TEMP_PASSWORD',
    'Hermandad2024!',
  ]);

  if (unsafePasswords.has(temporaryPassword) || temporaryPassword.length < 12) {
    throw new Error('Configura ADMIN_PASSWORD en .env con una clave temporal segura de al menos 12 caracteres');
  }

  return [{
    codigoHVP:    'HVP-ADMIN',
    nombre:       'Administrador',
    apellido:     'Maestro',
    email:        'admin@hermandad.gob.do',
    departamento: null,
    rol:          'superadmin',
    passwordHash: temporaryPassword,
    debecambiarPassword: true,
  }];
};

async function seedDev() {
  console.log('📦  Modo: PostgreSQL (Neon) — DEV\n');

  // 1. Tabla test_miembros
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS test_miembros (
      id                    SERIAL PRIMARY KEY,
      cedula                VARCHAR(15)  UNIQUE NOT NULL,
      "noAfiliado"          VARCHAR(50),
      nombre                VARCHAR(200) NOT NULL,
      apellido              VARCHAR(200) NOT NULL,
      telefono              VARCHAR(50),
      email                 VARCHAR(150),
      "pensionNumero"       VARCHAR(30),
      "codigoPension"       VARCHAR(30),
      "cuentaTransferencia" VARCHAR(30),
      rango                 VARCHAR(100),
      institucion           VARCHAR(150),
      created_at            TIMESTAMP DEFAULT NOW()
    )
  `);

  let nuevosMiembros = 0;
  for (const m of TEST_MIEMBROS) {
    const exists = await sequelize.query(
      `SELECT id FROM test_miembros WHERE cedula = :cedula`,
      { replacements: { cedula: m.cedula }, type: QueryTypes.SELECT }
    );
    if (!exists.length) {
      await sequelize.query(
        `INSERT INTO test_miembros
           (cedula, "noAfiliado", nombre, apellido, telefono, email,
            "pensionNumero", "codigoPension", "cuentaTransferencia", rango, institucion)
         VALUES (:cedula, :noAfiliado, :nombre, :apellido, :telefono, :email,
                 :pensionNumero, :codigoPension, :cuentaTransferencia, :rango, :institucion)`,
        { replacements: m, type: QueryTypes.INSERT }
      );
      nuevosMiembros++;
    }
  }
  const [{ total: tm }] = await sequelize.query(
    `SELECT COUNT(*) AS total FROM test_miembros`, { type: QueryTypes.SELECT }
  );
  console.log(`✅  Miembros de prueba : ${nuevosMiembros} nuevos (total: ${tm})`);

  // 2. Categorías
  let nuevasCats = 0;
  for (const cat of CATEGORIES) {
    const [, created] = await Category.findOrCreate({ where: { nombre: cat.nombre }, defaults: cat });
    if (created) nuevasCats++;
  }
  console.log(`✅  Categorías         : ${nuevasCats} nuevas (total: ${await Category.count()})`);

  // 3. Usuarios app móvil
  let nuevosUsers = 0;
  for (const u of TEST_APP_USERS) {
    const [, created] = await AppAuth.findOrCreate({
      where: { cedula: strip(u.cedula) },
      defaults: { cedula: strip(u.cedula), pinHash: u.pin, rol: u.rol },
    });
    if (created) nuevosUsers++;
  }
  console.log(`✅  Usuarios app móvil : ${nuevosUsers} nuevos (total: ${await AppAuth.count()})`);

  // 4. Admins HVP del panel
  let nuevosAdmins = 0;
  for (const a of HVP_ADMINS) {
    const [, created] = await AdminUser.findOrCreate({
      where: { codigoHVP: a.codigoHVP },
      defaults: a,
    });
    if (created) nuevosAdmins++;
  }
  console.log(`✅  Admins panel HVP   : ${nuevosAdmins} nuevos (total: ${await AdminUser.count()})`);

  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔑  CREDENCIALES DE PRUEBA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  APP MÓVIL (cédula + PIN):
    ${format('00111709903')}  PIN: 1234  → Antonio De La Cruz
    ${format('00300656303')}  PIN: 1234  → Euripides Candelario
    ${format('03103615229')}  PIN: 1234  → Jose Ovidio Rodriguez

  PANEL ADMIN (código HVP + contraseña):
    HVP-ADMIN  →  ${process.env.ADMIN_PASSWORD || 'Hermandad2024!'}   (Superadmin — ve TODO)
    HVP-MED    →  Medico2024!        (Admin — Médico y Salud)
    HVP-LEG    →  Legal2024!         (Admin — Legal y Asesoría)
    HVP-ADM    →  Admin2024!         (Admin — Administrativo)
    HVP-BEN    →  Beneficios2024!    (Admin — Beneficios y Pagos)

  MODO DEMO (sin backend):
    HVP-ADMIN  contraseña: DEMO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
}

async function seedProd() {
  console.log('📦  Modo: SQL Server (Hermandad) — PRODUCCIÓN\n');

  let nuevasCats = 0;
  for (const cat of CATEGORIES) {
    const [, created] = await Category.findOrCreate({ where: { nombre: cat.nombre }, defaults: cat });
    if (created) nuevasCats++;
  }
  console.log(`✅  Categorías: ${nuevasCats} nuevas (total: ${await Category.count()})`);

  for (const a of getProductionAdmins()) {
    const [, created] = await AdminUser.findOrCreate({
      where: { codigoHVP: a.codigoHVP },
      defaults: a,
    });
    if (created) console.log(`✅  Admin creado: ${a.codigoHVP} — ${a.departamento || 'Sin filtro (Superadmin)'}`);
    else         console.log(`ℹ️   Admin existe: ${a.codigoHVP}`);
  }
}

async function seed() {
  await connectDB();
  await sequelize.sync({ alter: false, force: false });
  console.log('\n--- Iniciando seed ---\n');
  if (IS_DEV) await seedDev();
  else        await seedProd();
  console.log('\n🎉  Seed completado\n');
  process.exit(0);
}

seed().catch(err => {
  console.error('\n❌  Error:', err.message);
  process.exit(1);
});
