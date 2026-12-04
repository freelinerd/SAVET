const { QueryTypes } = require('sequelize');
const { hermandadSequelize } = require('../config/database');

const IS_DEV = process.env.DEV_MODE === 'true';

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Consulta prestamos activos en la base oficial de la Hermandad.
 * No escribe ni sincroniza informacion hacia SAVET.
 */
const getActiveLoansBySocioId = async (socioId) => {
  if (IS_DEV || !socioId) return [];

  const rows = await hermandadSequelize.query(
    `SELECT
       p.PrestamoID                                      AS "prestamoId",
       p.Numero                                          AS numero,
       p.Monto                                           AS monto,
       p.MontoCuota                                      AS "montoCuota",
       p.CantidadCuotas                                  AS "cantidadCuotas",
       p.CuotasPendientes                                AS "cuotasPendientes",
       p.FechaInicio                                     AS "fechaInicio",
       p.FechaProximaCuota                              AS "fechaProximaCuota",
       p.FechaUltimoPago                                AS "fechaUltimoPago",
       gd.Valor                                          AS "estadoCodigo",
       gd.Descripcion                                    AS "estadoDescripcion",
       voucher.PrestamoBalance                           AS balance,
       voucher.PrestamoDeudaNetaActual                   AS "deudaNetaActual",
       voucher.CuotaMensual                              AS "cuotaMensual",
       voucher.CuotasPendientes                          AS "cuotasPendientesBoucher",
       voucher.CuotasPagadas                             AS "cuotasPagadas"
     FROM [Prestamo].[Prestamo] p
     INNER JOIN [General].[GenericaDetalle] gd
       ON gd.GenericaDetalleID = p.EstatusPrestamoGenID
      AND gd.GenericaID = 21
     OUTER APPLY (
       SELECT TOP (1)
         sb.PrestamoBalance,
         sb.PrestamoDeudaNetaActual,
         sb.CuotaMensual,
         sb.CuotasPendientes,
         sb.CuotasPagadas
       FROM [Cooperativa].[SocioBoucher] sb
       WHERE sb.SocioID = p.SocioID
         AND sb.PrestamoID = p.PrestamoID
         AND sb.Activo = 1
       ORDER BY
         COALESCE(sb.ModifiedOn, sb.CreatedOn) DESC,
         sb.SocioBoucherID DESC
     ) voucher
     WHERE p.SocioID = :socioId
       AND gd.Valor = 'A'
       AND p.AnulaOn IS NULL
     ORDER BY p.FechaInicio DESC, p.PrestamoID DESC`,
    {
      replacements: { socioId },
      type: QueryTypes.SELECT,
    },
  );

  return rows.map((row) => ({
    ...row,
    monto: toNumber(row.monto),
    montoCuota: toNumber(row.montoCuota),
    cantidadCuotas: toNumber(row.cantidadCuotas),
    cuotasPendientes: toNumber(row.cuotasPendientes),
    balance: toNumber(row.balance),
    deudaNetaActual: toNumber(row.deudaNetaActual),
    cuotaMensual: toNumber(row.cuotaMensual),
    cuotasPendientesBoucher: toNumber(row.cuotasPendientesBoucher),
    cuotasPagadas: toNumber(row.cuotasPagadas),
  }));
};

module.exports = { getActiveLoansBySocioId, toNumber };
