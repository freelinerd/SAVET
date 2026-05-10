const { Sequelize } = require('sequelize');

/**
 * Conexión a la base de datos.
 *
 * DEV_MODE=true  → PostgreSQL (Neon.tech) para desarrollo y pruebas
 * DEV_MODE=false → SQL Server (Hermandad) para producción
 *
 * Solo cambia la variable DEV_MODE en .env para alternar entre ambas.
 */

let sequelize;

if (process.env.DEV_MODE === 'true') {
  // ── PostgreSQL (Neon.tech) ──────────────────────────────────────
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    dialectOptions: {
      ssl: { require: true, rejectUnauthorized: false },
    },
    logging: (msg) => console.log(`[SQL] ${msg}`),
  });
} else {
  // ── SQL Server (Hermandad) ──────────────────────────────────────
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
      host:    process.env.DB_HOST,
      port:    parseInt(process.env.DB_PORT) || 1433,
      dialect: 'mssql',
      dialectOptions: {
        options: {
          encrypt:                process.env.DB_ENCRYPT     === 'true',
          trustServerCertificate: process.env.DB_TRUST_CERT  === 'true',
          enableArithAbort:       true,
          requestTimeout:         30000,
        },
      },
      logging: process.env.NODE_ENV === 'development'
        ? (msg) => console.log(`[SQL] ${msg}`)
        : false,
    }
  );
}

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    const modo = process.env.DEV_MODE === 'true' ? 'PostgreSQL (Neon)' : 'SQL Server (Hermandad)';
    console.log(`✅  Conectado a: ${modo}`);
  } catch (err) {
    console.error('❌  Error de conexión:', err.message);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };