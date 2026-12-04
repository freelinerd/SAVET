const { sequelize, hermandadSequelize } = require('../config/database');
const { QueryTypes } = require('sequelize');
const { isValid, format, strip } = require('../utils/cedula');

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
       NULL AS "fechaUltimoDescuento",
       NULL AS "fechaRenuncia",
       NULL AS "socioEstadoCodigo",
       NULL AS "socioEstadoDescripcion"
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
       s.FechaRenuncia          AS "fechaRenuncia",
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
       sp.RangoID               AS "rangoId",
       ste.Codigo               AS "socioEstadoCodigo",
       ste.Descripcion          AS "socioEstadoDescripcion"
     FROM [Cooperativa].[Socio] s
     INNER JOIN [Pensionado].[SocioPensionado] sp ON s.SocioID = sp.SocioID
     LEFT JOIN [Cooperativa].[SocioTipoEstatus] ste
       ON ste.SocioTipoEstatusID = s.SocioTipoEstatusID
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

const directoryColumns = {
  cedula: IS_DEV ? ['m.cedula'] : ['m.Cedula11Digitos', 'm.CedulaDigitos', 'm.Identificacion'],
  afiliado: [IS_DEV ? 'm."noAfiliado"' : 'm.NumeroSocio'],
  nombre: IS_DEV ? ['m.nombre', 'm.apellido'] : ['m.Nombres', 'm.Apellidos'],
  telefono: IS_DEV ? ['m.telefono'] : ['m.Telefono1'],
};

const escapeLike = value => value.replace(/[!%_\[]/g, '!$&');
const memberPagination = (limit, offset) => ({
  limit: Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 25)),
  offset: Math.min(1000000, Math.max(0, Number.parseInt(offset, 10) || 0)),
});

const readDirectoryFilters = (params, fields = Object.keys(directoryColumns)) => {
  const { q = '', field = 'todos', sort = 'asc', limit, offset } = params;
  if (typeof q !== 'string' || q.length > 120 || !['todos', ...fields].includes(field) || !['asc', 'desc'].includes(sort)) return null;
  const filters = {};
  for (const key of fields) {
    const value = params[key] ?? '';
    if (typeof value !== 'string' || value.length > 120) return null;
    if (value.trim()) filters[key] = value.trim();
  }
  return { query: q, field, sort, filters, exactColumns: params.exactColumns === '1',
    searchFields: fields, ...memberPagination(limit, offset) };
};

const queryMemberDirectory = async ({ query = '', field = 'todos', sort = 'asc', limit = 25, offset = 0, filters = {}, exactColumns = false, searchFields = Object.keys(directoryColumns), memberIds, keysOnly = false } = {}) => {
  const { limit: pageSize, offset: skip } = memberPagination(limit, offset);
  const like = IS_DEV ? 'ILIKE' : 'LIKE';
  const direction = sort === 'desc' ? 'DESC' : 'ASC';
  const columns = directoryColumns;
  const id = IS_DEV ? 'm.id' : 'm.SocioID';
  const replacements = { limit: pageSize + 1, offset: skip };
  const conditions = IS_DEV ? [] : [
    'm.FechaFallecido IS NULL',
    'EXISTS (SELECT 1 FROM [Pensionado].[SocioPensionado] p WHERE p.SocioID = m.SocioID)',
  ];

  const criteria = [[field, query.trim(), false], ...Object.entries(filters).map(([key, value]) => [key, value, exactColumns])]
    .filter(([, value]) => value);
  for (const [index, [key, q, exact]] of criteria.entries()) {
    const digits = q.replace(/[\s-]/g, '');
    const exactCedula = /^\d{11}$/.test(digits);
    const searchField = key === 'todos' && exactCedula ? 'cedula' : key;
    const include = key => (searchField === 'todos' && searchFields.includes(key)) || searchField === key;
    const tests = [];
    const suffix = index ? String(index) : '';
    const textParam = `q${suffix}`;
    const cedulaParam = `cedula${suffix}`;
    const formattedParam = `formattedCedula${suffix}`;
    replacements[textParam] = exact ? q : `%${escapeLike(q)}%`;
    const compareText = expression => exact
      ? `LOWER(TRIM(${expression})) = LOWER(:${textParam})`
      : `${expression} ${like} :${textParam} ESCAPE '!'`;
    if (include('cedula') && /^\d+$/.test(digits)) {
      replacements[cedulaParam] = exactCedula || exact ? digits : `%${digits}%`;
      if (exactCedula) replacements[formattedParam] = format(digits);
      columns.cedula.forEach(column => {
        tests.push(exactCedula
          ? (IS_DEV || column === 'm.Identificacion' ? `${column} IN (:${cedulaParam}, :${formattedParam})` : `${column} = :${cedulaParam}`)
          : exact ? `REPLACE(${column}, '-', '') = :${cedulaParam}` : `REPLACE(${column}, '-', '') LIKE :${cedulaParam}`);
      });
    }
    if (include('nombre')) {
      const [first, last] = columns.nombre;
      tests.push(compareText(`CONCAT(${first}, ' ', ${last})`));
      if (!exact) tests.push(compareText(`CONCAT(${last}, ' ', ${first})`));
    }
    if (include('afiliado')) tests.push(compareText(`CAST(${columns.afiliado[0]} AS ${IS_DEV ? 'text' : 'nvarchar(100)'})`));
    if (include('telefono')) tests.push(compareText(columns.telefono[0]));
    if (!tests.length) return { members: [], limit: pageSize, offset: skip, hasMore: false };
    conditions.push(`(${tests.join(' OR ')})`);
  }

  if (memberIds) {
    if (!memberIds.length) return { members: [], limit: pageSize, offset: skip, hasMore: false };
    conditions.push(`${id} IN (:memberIds)`);
    replacements.memberIds = memberIds;
  }

  const [first, last] = columns.nombre;
  const profileColumns = keysOnly ? '' : `, ${columns.afiliado[0]} AS "noAfiliado", ${first} AS nombre, ${last} AS apellido, ${columns.telefono[0]} AS telefono`;
  const rows = await readDb.query(
    `SELECT ${id} AS id, ${columns.cedula[0]} AS cedula${profileColumns}
     FROM ${IS_DEV ? 'test_miembros' : '[Cooperativa].[Socio]'} m
     ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
     ORDER BY ${last} ${direction}, ${first} ${direction}, ${id} ${direction}
     ${keysOnly ? '' : (IS_DEV ? 'LIMIT :limit OFFSET :offset' : 'OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY')}`,
    { replacements, type: QueryTypes.SELECT }
  );
  return { members: keysOnly ? rows : rows.slice(0, pageSize), limit: pageSize, offset: skip, hasMore: !keysOnly && rows.length > pageSize };
};

const listMembers = options => queryMemberDirectory(options);
const listMemberKeys = async options => (await queryMemberDirectory({ ...options, keysOnly: true })).members;

const listAccessIdentities = async cedulas => {
  if (!cedulas.length) return new Map();
  const limited = cedulas.length <= 500;
  const rows = await readDb.query(IS_DEV ? `
    SELECT cedula, nombre, apellido, "noAfiliado", rango
    FROM test_miembros
    ${limited ? "WHERE REPLACE(cedula, '-', '') IN (:cedulas)" : ''}
  ` : `
    SELECT s.Cedula11Digitos AS cedula, s.Nombres AS nombre, s.Apellidos AS apellido,
      s.NumeroSocio AS "noAfiliado", (SELECT TOP 1 r.Descripcion
        FROM [Pensionado].[SocioPensionado] sp
        LEFT JOIN [Pensionado].[Rango] r ON r.RangoID = sp.RangoID
        WHERE sp.SocioID = s.SocioID) AS rango
    FROM [Cooperativa].[Socio] s
    WHERE s.FechaFallecido IS NULL
      AND EXISTS (SELECT 1 FROM [Pensionado].[SocioPensionado] sp WHERE sp.SocioID = s.SocioID)
      ${limited ? 'AND s.Cedula11Digitos IN (:cedulas)' : ''}
  `, { type: QueryTypes.SELECT, replacements: limited ? { cedulas } : {} });
  return new Map(rows.map(row => [strip(row.cedula), row]));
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

module.exports = { findMemberByCedula, memberExists, searchMembers, listMembers, listMemberKeys, readDirectoryFilters, listAccessIdentities };
