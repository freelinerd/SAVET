const { Sequelize } = require('sequelize');

const isDev = process.env.DEV_MODE === 'true';
const isDevelopmentLog = process.env.NODE_ENV === 'development';

const logging = isDevelopmentLog ? (msg) => console.log(`[SQL] ${msg}`) : false;

const sqlServerOptions = {
  host:    process.env.DB_HOST,
  port:    parseInt(process.env.DB_PORT, 10) || 1433,
  dialect: 'mssql',
  dialectOptions: {
    options: {
      encrypt:                process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: process.env.DB_TRUST_CERT === 'true',
      enableArithAbort:       true,
      requestTimeout:         30000,
    },
  },
  logging,
};

const createSqlServerConnection = ({ database, user, password }) =>
  new Sequelize(database, user, password, sqlServerOptions);

let sequelize;
let hermandadSequelize;

if (isDev) {
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    dialectOptions: {
      ssl: { require: true, rejectUnauthorized: false },
    },
    logging,
  });

  // En desarrollo, la tabla test_miembros vive en la misma base de prueba.
  hermandadSequelize = sequelize;
} else {
  const appDatabase = process.env.DB_APP_NAME || process.env.DB_NAME || 'dbSavetHermandad';
  const readDatabase = process.env.DB_READ_NAME || process.env.DB_HERMANDAD_NAME || 'SFA_Pensionado';

  sequelize = createSqlServerConnection({
    database: appDatabase,
    user:     process.env.DB_APP_USER || process.env.DB_USER,
    password: process.env.DB_APP_PASSWORD || process.env.DB_PASSWORD,
  });

  hermandadSequelize = createSqlServerConnection({
    database: readDatabase,
    user:     process.env.DB_READ_USER || process.env.DB_USER,
    password: process.env.DB_READ_PASSWORD || process.env.DB_PASSWORD,
  });
}

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    const appLabel = isDev
      ? 'PostgreSQL DEV'
      : `SQL Server SAVET (${process.env.DB_APP_NAME || process.env.DB_NAME || 'dbSavetHermandad'})`;
    console.log(`Conectado a base SAVET: ${appLabel}`);

    if (!isDev) {
      await hermandadSequelize.authenticate();
      console.log(`Conectado a base Hermandad solo lectura: ${process.env.DB_READ_NAME || process.env.DB_HERMANDAD_NAME || 'SFA_Pensionado'}`);
    }
  } catch (err) {
    console.error('Error de conexion:', err.message);
    process.exit(1);
  }
};

module.exports = { sequelize, hermandadSequelize, connectDB };
