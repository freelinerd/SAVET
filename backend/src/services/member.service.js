const { sequelize, hermandadSequelize } = require('../config/database');
const { QueryTypes } = require('sequelize');
const { isValid } = require('../utils/cedula');

/**
 * MemberService
 *
 * DEV_MODE=true  → consulta test_miembros (tabla de prueba en PostgreSQL)
 * DEV_MODE=false → consulta Cooperativa.Socio + Pensionado.SocioPensionado (SQL Server)
 *
 * El resto del sistema (auth, requests, etc.) no sabe ni le importa
 * cuál modo está activo — siempre recibe el mismo objeto de respuesta.
 */

const IS_DEV = process.env.DEV_MODE === 'true';
const readDb = IS_DEV ? sequelize : hermandadSequelize;

// ── MODO DEV: tabla de prueba en PostgreSQL ───────────────────────
const findMemberByCedulaDev = async (cedula) => {
  const cedulaLimpia = cedula.replace(/-/g, '');
  const results = await readDb.query(
    `SELECT
       id, cedula, "noAfiliado", nombre, apellido,
       telefono, email, "pensionNumero", "codigoPension",
       "cuentaTransferencia", rango, institucion,
       NULL AS "cedulaDescuentos",
       institucion AS "institucionOrigen",
       NULL AS "fechaIngreso",
       NULL AS "fechaNacimiento",
       NULL AS "telefono2",
       NULL AS direccion,
       NULL AS sueldo,
       NULL AS "ahorroMensual",
       NULL AS "aporteMensual",
       NULL AS "fechaPrimerDescuento",
       NULL AS "fechaUltimoDescuento"
     FROM test_miembros
     WHERE cedula = :cedula OR cedula = :cedulaFmt`,
    {
      replacements: {
        cedula:    cedulaLimpia,
        cedulaFmt: cedula,
      },
      type: QueryTypes.SELECT,
    }
  );
  return results.length > 0 ? results[0] : null;
};

const searchMembersDev = async (query) => {
  const results = await readDb.query(
    `SELECT id, cedula, "noAfiliado", nombre, apellido, telefono, email
     FROM test_miembros
     WHERE cedula ILIKE :q OR "noAfiliado" ILIKE :q OR nombre ILIKE :q OR apellido ILIKE :q
     LIMIT 20`,
    { replacements: { q: `%${query}%` }, type: QueryTypes.SELECT }
  );
  return results;
};

// ── MODO PRODUCCIÓN: tablas reales de la Hermandad (SQL Server) ───
const findMemberByCedulaProd = async (cedula) => {
  const cedulaLimpia = cedula.replace(/-/g, '');
  const results = await readDb.query(
    `SELECT
       s.SocioID                AS id,
       s.Cedula11Digitos        AS cedula,
       s.NumeroSocio            AS "noAfiliado",
       s.Nombres                AS nombre,
       s.Apellidos              AS apellido,
       s.Telefono1              AS telefono,
       s.Telefono2              AS telefono2,
       s.EmailPrincipal         AS email,
       s.FechaIngreso           AS "fechaIngreso",
       s.FechaNacimiento        AS "fechaNacimiento",
       s.Direccion              AS direccion,
       sp.PensionNumero         AS "pensionNumero",
       sp.CodigoPension         AS "codigoPension",
       sp.CuentaTransferencia   AS "cuentaTransferencia",
       sp.Sueldo                AS sueldo,
       sp.AhorroMensual         AS "ahorroMensual",
       sp.AporteMensual         AS "aporteMensual",
       sp.FechaPrimerDescuento  AS "fechaPrimerDescuento",
       sp.FechaUltimoDescuento  AS "fechaUltimoDescuento",
       sp.CedulaDescuentos      AS "cedulaDescuentos",
       i.Descripcion            AS institucion,
       i.Descripcion            AS "institucionOrigen",
       r.Descripcion            AS rango,
       sp.InstitucionID         AS "institucionId",
       sp.RangoID               AS "rangoId"
     FROM [Cooperativa].[Socio] s
     INNER JOIN [Pensionado].[SocioPensionado] sp ON s.SocioID = sp.SocioID
     LEFT JOIN [Pensionado].[Institucion] i ON i.InstitucionID = sp.InstitucionID
     LEFT JOIN [Pensionado].[Rango] r ON r.RangoID = sp.RangoID
     WHERE (
          s.Cedula11Digitos = :cedula11
       OR s.CedulaDigitos   = :cedulaDigitos
       OR s.Identificacion  = :identificacion
     )
       AND s.FechaFallecido IS NULL`,
    {
      replacements: {
        cedula11:      cedulaLimpia,
        cedulaDigitos: cedulaLimpia,
        identificacion: cedula,
      },
      type: QueryTypes.SELECT,
    }
  );
  return results.length > 0 ? results[0] : null;
};

const searchMembersProd = async (query) => {
  const results = await readDb.query(
    `SELECT TOP 20
       s.SocioID         AS id,
       s.Cedula11Digitos AS cedula,
       s.NumeroSocio     AS noAfiliado,
       s.Nombres         AS nombre,
       s.Apellidos       AS apellido,
       s.Telefono1       AS telefono,
       s.EmailPrincipal  AS email
     FROM [Cooperativa].[Socio] s
     WHERE (
          s.Cedula11Digitos LIKE :q
       OR s.CedulaDigitos   LIKE :q
       OR s.Identificacion  LIKE :q
       OR s.NumeroSocio     LIKE :q
       OR s.Nombres         LIKE :q
       OR s.Apellidos       LIKE :q
     )
       AND s.FechaFallecido IS NULL
     ORDER BY s.Apellidos, s.Nombres`,
    { replacements: { q: `%${query}%` }, type: QueryTypes.SELECT }
  );
  return results;
};

// ── Exports — misma interfaz sin importar el modo ─────────────────
const findMemberByCedula = IS_DEV ? findMemberByCedulaDev : findMemberByCedulaProd;
const searchMembersByText = IS_DEV ? searchMembersDev : searchMembersProd;
const searchMembers = async (query) => {
  if (isValid(query)) {
    const exact = await findMemberByCedula(query);
    return exact ? [exact] : [];
  }
  return searchMembersByText(query);
};
const memberExists       = async (cedula) => (await findMemberByCedula(cedula)) !== null;

module.exports = { findMemberByCedula, memberExists, searchMembers };
