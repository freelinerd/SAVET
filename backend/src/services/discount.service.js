const { QueryTypes } = require('sequelize');
const { discountsSequelize } = require('../config/database');
const { strip } = require('../utils/cedula');

const IS_DEV = process.env.DEV_MODE === 'true';
const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const normalizeCedula = value => strip(String(value || ''))
  .replace(/\s/g, '')
  .replace(/\./g, '');

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const money = (value) => {
  const parsed = toNumber(value);
  if (parsed === null) return null;
  return `RD$ ${parsed.toLocaleString('es-DO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const periodLabel = (value) => {
  const period = Number(value);
  if (!Number.isInteger(period)) return null;
  const month = period % 100;
  const year = Math.floor(period / 100);
  if (month < 1 || month > 12 || year < 2000) return String(value);
  return `${MONTHS[month - 1]} ${year}`;
};

const emptySummary = (overrides = {}) => ({
  disponible: false,
  ambiguo: false,
  periodo: null,
  periodoLabel: null,
  sueldoBruto: null,
  sueldoNeto: null,
  totalDescuentos: null,
  detalles: [],
  aviso: 'No encontramos descuentos oficiales para el ultimo periodo disponible.',
  ...overrides,
});

const findByCode = (detalles, ...codes) => {
  const expected = codes.map(code => String(code).toUpperCase());
  return detalles.find((item) => expected.includes(String(item.codigo || '').toUpperCase())) || null;
};

const getLatestPayrollDiscounts = async (cedula, options = {}) => {
  if (IS_DEV) {
    return emptySummary({
      aviso: 'La consulta de nomina oficial no esta disponible en modo desarrollo.',
    });
  }

  const cedulaLimpia = normalizeCedula(cedula);
  if (!cedulaLimpia) return emptySummary();

  let periodo = options.periodo || null;
  if (!periodo) {
    const [latest] = await discountsSequelize.query(
      'SELECT MAX([Periodo]) AS periodo FROM [dbo].[SocioDescuentoDetalle]',
      { type: QueryTypes.SELECT },
    );
    periodo = latest?.periodo || null;
  }
  if (!periodo) return emptySummary();

  const rows = await discountsSequelize.query(
    `SELECT
       sd.[SocioDescuentoID]                           AS "socioDescuentoId",
       d.[ConceptoDescuentoID]                         AS "conceptoDescuentoId",
       COALESCE(c.[Codigo] COLLATE DATABASE_DEFAULT, d.[Concepto] COLLATE DATABASE_DEFAULT)
                                                        AS codigo,
       COALESCE(c.[Descripcion] COLLATE DATABASE_DEFAULT, d.[Concepto] COLLATE DATABASE_DEFAULT)
                                                        AS concepto,
       SUM(d.[Valor])                                   AS valor,
       COUNT_BIG(*)                                     AS aplicaciones
     FROM [dbo].[SocioDescuentoDetalle] d
     INNER JOIN [dbo].[SocioDescuento] sd
       ON sd.[SocioDescuentoID] = d.[SocioDescuentoID]
     LEFT JOIN [dbo].[ConceptoDescuento] c
       ON c.[ConceptoDescuentoID] = d.[ConceptoDescuentoID]
     WHERE d.[Periodo] = :periodo
       AND REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(sd.[Cedula])), '-', ''), ' ', ''), '.', '') = :cedula
     GROUP BY
       sd.[SocioDescuentoID],
       d.[ConceptoDescuentoID],
       COALESCE(c.[Codigo] COLLATE DATABASE_DEFAULT, d.[Concepto] COLLATE DATABASE_DEFAULT),
       COALESCE(c.[Descripcion] COLLATE DATABASE_DEFAULT, d.[Concepto] COLLATE DATABASE_DEFAULT),
       c.[Orden]
     ORDER BY c.[Orden], d.[ConceptoDescuentoID]`,
    {
      replacements: { periodo, cedula: cedulaLimpia },
      type: QueryTypes.SELECT,
    },
  );

  const headerIds = [...new Set(rows.map(row => String(row.socioDescuentoId)))];
  const etiquetaPeriodo = periodLabel(periodo);

  if (headerIds.length > 1) {
    return emptySummary({
      ambiguo: true,
      periodo,
      periodoLabel: etiquetaPeriodo,
      aviso: 'Encontramos mas de un registro de nomina para esta cedula. Contacte a la Hermandad para validarlo.',
    });
  }

  const detalles = rows.map(row => ({
    codigo: row.codigo || null,
    conceptoDescuentoId: row.conceptoDescuentoId || null,
    concepto: row.concepto || 'Descuento',
    monto: toNumber(row.valor),
    montoLabel: money(row.valor),
    aplicaciones: Number(row.aplicaciones) || 0,
  }));

  if (!detalles.length) {
    return emptySummary({ periodo, periodoLabel: etiquetaPeriodo });
  }

  const sueldoBruto = findByCode(detalles, '1', '001');
  const sueldoNeto = findByCode(detalles, '2', '002');
  const totalDescuentos = findByCode(detalles, '3', '003');

  return {
    disponible: true,
    ambiguo: false,
    periodo,
    periodoLabel: etiquetaPeriodo,
    sueldoBruto: sueldoBruto?.monto ?? null,
    sueldoNeto: sueldoNeto?.monto ?? null,
    totalDescuentos: totalDescuentos?.monto ?? null,
    detalles,
    aviso: 'Informacion consultada directamente de la nomina oficial de la Hermandad.',
  };
};

module.exports = {
  emptySummary,
  findByCode,
  getLatestPayrollDiscounts,
  money,
  normalizeCedula,
  periodLabel,
};
