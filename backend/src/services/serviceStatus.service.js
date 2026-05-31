const { Op } = require('sequelize');
const { findMemberByCedula } = require('./member.service');
const AppServiceSubscription = require('../models/AppServiceSubscription');
const { strip, format } = require('../utils/cedula');
const {
  findByCode,
  getLatestPayrollDiscounts,
  money: payrollMoney,
} = require('./discount.service');

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const money = (value, currency = 'DOP') => {
  const n = toNumber(value);
  if (n === null) return null;
  const symbol = currency === 'DOP' ? 'RD$' : currency;
  return `${symbol} ${n.toLocaleString('es-DO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const dateOnly = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toISOString().slice(0, 10);
};

const maskAccount = (value) => {
  if (!value) return null;
  const raw = String(value).replace(/\s/g, '');
  if (raw.length <= 4) return raw;
  return `Terminada en ${raw.slice(-4)}`;
};

const cleanDetails = (details) => details.filter((d) => d.value !== null && d.value !== undefined && d.value !== '');

const buildCooperativaService = (member, includeFinancial = true) => ({
  id: 'cooperativa',
  tipo: 'cooperativa',
  nombre: 'Cooperativa',
  estado: member?.noAfiliado ? 'activo' : 'por_confirmar',
  estadoLabel: member?.noAfiliado ? 'Activo' : 'Por confirmar',
  resumen: member?.noAfiliado
    ? `Socio ${member.noAfiliado}`
    : 'No encontramos numero de socio en el perfil.',
  prioridad: 'normal',
  actualizadoEn: dateOnly(member?.fechaUltimoDescuento) || dateOnly(member?.fechaIngreso),
  balanceTitulo: null,
  balanceLabel: null,
  montoTitulo: includeFinancial
    ? (member?.ahorroMensual ? 'Ahorro mensual' : 'Aporte mensual')
    : null,
  montoLabel: includeFinancial
    ? (money(member?.ahorroMensual) || money(member?.aporteMensual))
    : null,
  detalles: cleanDetails([
    { label: 'No. de afiliado', value: member?.noAfiliado },
    { label: 'Fecha de ingreso', value: dateOnly(member?.fechaIngreso) },
    ...(includeFinancial ? [
      { label: 'Aporte mensual', value: money(member?.aporteMensual) },
      { label: 'Ultimo descuento', value: dateOnly(member?.fechaUltimoDescuento) },
    ] : []),
  ]),
  mensajeAyuda: 'Si algun dato no luce correcto, contacte a la Hermandad para validarlo.',
});

const buildPensionService = (member, includeFinancial = true) => ({
  id: 'pension',
  tipo: 'pension',
  nombre: 'Pension',
  estado: member?.pensionNumero || member?.codigoPension ? 'activo' : 'por_confirmar',
  estadoLabel: member?.pensionNumero || member?.codigoPension ? 'Registrada' : 'Por confirmar',
  resumen: member?.pensionNumero
    ? `Pension ${member.pensionNumero}`
    : 'No encontramos numero de pension en el perfil.',
  prioridad: 'normal',
  actualizadoEn: dateOnly(member?.fechaUltimoDescuento),
  balanceTitulo: null,
  balanceLabel: null,
  montoTitulo: includeFinancial ? 'Pension mensual' : null,
  montoLabel: includeFinancial ? money(member?.sueldo) : null,
  detalles: cleanDetails([
    { label: 'No. de pension', value: member?.pensionNumero },
    { label: 'Codigo de pension', value: member?.codigoPension },
    ...(includeFinancial ? [
      { label: 'Cuenta de deposito', value: maskAccount(member?.cuentaTransferencia) },
      { label: 'Primer descuento', value: dateOnly(member?.fechaPrimerDescuento) },
      { label: 'Ultimo descuento', value: dateOnly(member?.fechaUltimoDescuento) },
    ] : []),
  ]),
  mensajeAyuda: 'La cuenta se muestra protegida por seguridad.',
});

const buildPayrollSummaryService = (payroll) => ({
  id: 'nomina_descuentos',
  tipo: 'nomina',
  nombre: 'Descuentos de nomina',
  estado: payroll.ambiguo ? 'por_confirmar' : 'activo',
  estadoLabel: payroll.ambiguo ? 'Requiere validacion' : 'Consultados',
  resumen: payroll.ambiguo
    ? payroll.aviso
    : `Periodo ${payroll.periodoLabel || payroll.periodo}`,
  prioridad: payroll.ambiguo ? 'media' : 'normal',
  actualizadoEn: null,
  balanceTitulo: null,
  balanceLabel: null,
  montoTitulo: payroll.ambiguo ? null : 'Total descontado',
  montoLabel: payroll.ambiguo ? null : payrollMoney(payroll.totalDescuentos),
  detalles: payroll.ambiguo ? [] : cleanDetails([
    { label: 'Periodo', value: payroll.periodoLabel || payroll.periodo },
    { label: 'Sueldo bruto', value: payrollMoney(payroll.sueldoBruto) },
    { label: 'Total descuentos', value: payrollMoney(payroll.totalDescuentos) },
    { label: 'Sueldo neto', value: payrollMoney(payroll.sueldoNeto) },
  ]),
  mensajeAyuda: payroll.aviso,
});

const buildPayrollSignalService = (payroll, code, config) => {
  const detail = findByCode(payroll.detalles || [], code);
  if (!detail) return null;

  return {
    id: config.id,
    tipo: config.tipo,
    nombre: config.nombre,
    estado: 'activo',
    estadoLabel: 'Registrado',
    resumen: config.resumen,
    prioridad: 'normal',
    actualizadoEn: null,
    balanceTitulo: null,
    balanceLabel: null,
    montoTitulo: 'Descuento mensual',
    montoLabel: detail.montoLabel,
    detalles: cleanDetails([
      { label: 'Periodo', value: payroll.periodoLabel || payroll.periodo },
      { label: 'Concepto oficial', value: detail.concepto },
    ]),
    mensajeAyuda: config.mensajeAyuda,
  };
};

const serviceLabel = (estado) => {
  const labels = {
    activo: 'Activo',
    al_dia: 'Al dia',
    pendiente: 'Pendiente',
    suspendido: 'Suspendido',
    vencido: 'Vencido',
    por_confirmar: 'Por confirmar',
    no_registrado: 'No registrado',
  };
  return labels[estado] || estado;
};

const priorityFor = (estado) => {
  if (['suspendido', 'vencido'].includes(estado)) return 'alta';
  if (['pendiente', 'por_confirmar'].includes(estado)) return 'media';
  return 'normal';
};

const buildAdditionalService = (row) => {
  const detalles = row.detalles || {};
  const customDetails = Object.entries(detalles).map(([label, value]) => ({
    label,
    value,
  }));

  return {
    id: `app_${row.id}`,
    tipo: row.tipoServicio,
    nombre: row.nombreServicio,
    estado: row.estado,
    estadoLabel: serviceLabel(row.estado),
    resumen: row.numeroReferencia
      ? `Referencia ${row.numeroReferencia}`
      : row.notas || 'Servicio registrado en su perfil.',
    prioridad: priorityFor(row.estado),
    actualizadoEn: dateOnly(row.fechaUltimoMovimiento || row.updatedAt),
    balanceTitulo: 'Balance',
    balanceLabel: money(row.balance, row.moneda),
    montoTitulo: 'Pago mensual',
    montoLabel: money(row.montoMensual, row.moneda),
    detalles: cleanDetails([
      { label: 'Referencia', value: row.numeroReferencia },
      { label: 'Fecha de inscripcion', value: dateOnly(row.fechaInscripcion) },
      ...customDetails,
    ]),
    mensajeAyuda: row.notas || 'Para cambios o correcciones, contacte a la Hermandad.',
  };
};

const getMyServiceStatus = async (cedula, options = {}) => {
  const visibility = {
    includePension: true,
    includeFinancial: true,
    includeDiscounts: true,
    includeServices: true,
    ...options,
  };
  const cedulaLimpia = strip(cedula);
  const member = await findMemberByCedula(cedulaLimpia);

  if (!member) {
    throw { statusCode: 404, message: 'No encontramos su perfil en la Hermandad.' };
  }

  const [additional, payroll] = await Promise.all([
    visibility.includeServices
      ? AppServiceSubscription.findAll({
        where: {
          cedula: { [Op.in]: [cedulaLimpia, format(cedulaLimpia)] },
          visibleMobile: true,
        },
        order: [['nombreServicio', 'ASC']],
      })
      : Promise.resolve([]),
    visibility.includeDiscounts
      ? getLatestPayrollDiscounts(member.cedulaDescuentos || cedulaLimpia)
      : Promise.resolve(null),
  ]);

  const payrollCards = payroll?.disponible || payroll?.ambiguo
    ? [
      buildPayrollSummaryService(payroll),
      ...(payroll?.disponible
        ? [
          buildPayrollSignalService(payroll, 'H56', {
            id: 'prestamo_nomina',
            tipo: 'prestamo',
            nombre: 'Prestamo',
            resumen: 'Descuento registrado en la nomina oficial.',
            mensajeAyuda: 'Este valor representa el descuento mensual, no el balance pendiente.',
          }),
          buildPayrollSignalService(payroll, 'H60', {
            id: 'plan_funerario_nomina',
            tipo: 'plan_funerario',
            nombre: 'Plan funerario',
            resumen: 'Descuento registrado en la nomina oficial.',
            mensajeAyuda: 'Para confirmar cobertura y beneficiarios, contacte a la Hermandad.',
          }),
        ].filter(Boolean)
        : []),
    ]
    : [];

  const servicios = [
    ...(visibility.includeServices ? [buildCooperativaService(member, visibility.includeFinancial)] : []),
    ...(visibility.includePension ? [buildPensionService(member, visibility.includeFinancial)] : []),
    ...payrollCards,
    ...additional.map(buildAdditionalService),
  ];

  return {
    titular: {
      cedula: format(cedulaLimpia),
      nombre: member.nombre || 'Miembro',
      apellido: member.apellido || '',
      noAfiliado: member.noAfiliado || null,
    },
    actualizadoEn: new Date().toISOString(),
    periodoNomina: payroll?.periodoLabel || null,
    descuentos: payroll,
    servicios,
    aviso: 'Estos datos son informativos. Para una certificacion oficial contacte a la Hermandad.',
  };
};

module.exports = { getMyServiceStatus };
