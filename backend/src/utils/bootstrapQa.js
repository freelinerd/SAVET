const AdminUser = require('../models/AdminUser');
const Category = require('../models/category');
const Request = require('../models/request');

async function bootstrapQa(sequelize, { initialAdminPassword }) {
  await sequelize.transaction(async transaction => {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS test_miembros (
        id SERIAL PRIMARY KEY,
        cedula VARCHAR(15) UNIQUE NOT NULL,
        "noAfiliado" VARCHAR(50),
        nombre VARCHAR(200) NOT NULL,
        apellido VARCHAR(200) NOT NULL,
        telefono VARCHAR(50),
        email VARCHAR(150),
        "pensionNumero" VARCHAR(30),
        "codigoPension" VARCHAR(30),
        "cuentaTransferencia" VARCHAR(30),
        rango VARCHAR(100),
        institucion VARCHAR(150),
        created_at TIMESTAMP DEFAULT NOW()
      )
    `, { transaction });
    await sequelize.query(`
      INSERT INTO test_miembros (cedula, "noAfiliado", nombre, apellido, email, rango, institucion)
      VALUES
        ('00000000001', 'QA-001', 'Veterano', 'Prueba Uno', 'qa-001@example.invalid', 'Capitan (R)', 'Institucion QA'),
        ('00000000002', 'QA-002', 'Veterana', 'Prueba Dos', 'qa-002@example.invalid', 'Coronel (R)', 'Institucion QA')
      ON CONFLICT (cedula) DO NOTHING
    `, { transaction });

    await AdminUser.findOrCreate({
      where: { codigoHVP: 'HVPQAADMIN' },
      defaults: {
        nombre: 'Administrador', apellido: 'QA', email: 'admin@example.invalid',
        rol: 'superadmin', passwordHash: initialAdminPassword, debecambiarPassword: true, activo: true,
      },
      transaction,
    });
    for (const [nombre, icono, departamento, cedulaUsuario, estado] of [
      ['Consulta de prueba', 'medical_services', 'M\xe9dico y Salud', '00000000001', 'pendiente'],
      ['Asistencia de prueba', 'support_agent', 'Soporte General', '00000000002', 'completado'],
    ]) {
      const [category] = await Category.findOrCreate({ where: { nombre }, defaults: { icono, departamento }, transaction });
      await Request.findOrCreate({
        where: { cedulaUsuario, categoriaId: category.id, descripcion: nombre },
        defaults: { departamento, estado },
        transaction,
      });
    }
  });
}

module.exports = { bootstrapQa };
