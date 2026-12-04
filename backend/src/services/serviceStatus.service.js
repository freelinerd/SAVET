const { Op } = require('sequelize');
const { findMemberByCedula } = require('./member.service');
const { getActiveLoansBySocioId } = require('./loan.service');
const AppServiceSubscription = require('../models/AppServiceSubscription');
const { strip, format } = require('../utils/cedula');
const {
  findByCode,
  getLatestPayrollDiscounts,
  money: payrollMoney,
} = require('./discount.service');

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const money = (value, currency = 'DOP') => {
  const parsed = toNumber(value);
  if (parsed === null) return null;
  const symbol = currency === 'DOP' ? 'RD$' : currency;
  return `${symbol} ${parsed.toLocaleString('es-DO', {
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

const cleanDetails = (details) => details.filter(
  detail => detail.value !== null && detail.value !== undefined && detail.value !== '',
);

const memberState = (member) => {
  const label = String(member?.socioEstadoDescripcion || '').trim();
  const code = String(member?.socioEstadoCodigo || '').trim().toUpperCase();
  const normalized = label.toLowerCase();

  if (member?.fechaRenuncia || /renunci|inactiv|suspend|cancel/.test(normalized)) {
    return { estado: 'suspendido', label: label || 'Inactivo', prioridad: 'alta' };
  }
  if (code === 'A' || /activo|vigente/.test(normalized)) {
    return { estado: 'activo', label: label || 'Activo', prioridad: 'normal' };
  }
  if (label) return { estado: 'por_confirmar', label, prioridad: 'media' };
  if (member?.noAfiliado) return { estado: 'activo', label: 'Activo', prioridad: 'normal' };
  return { estado: 'por_confirmar', label: 'Por confirmar', prioridad: 'media' };
};

const buildMembershipService = (member) => {
  const state = memberState(member);
  return {
    id: 'membresia',
    tipo: 'membresia',
    nombre: 'Estado como socio',
    estado: state.estado,
    estadoLabel: state.label,
    resumen: member?.noAfiliado
      ? `Número de socio ${member.noAfiliado}`
      : 'No encontramos un número de socio asociado.',
    prioridad: state.prioridad,
    actualizadoEn: dateOnly(member?.fechaUltimoDescuento) || dateOnly(member?.fechaIngreso),
    balanceTitulo: null,
    balanceLabel: null,
    montoTitulo: null,
    montoLabel: null,
    detalles: cleanDetails([
      { label: 'Número de socio', value: member?.noAfiliado },
      { label: 'Fecha de ingreso', value: dateOnly(member?.fechaIngreso) },
      { label: 'Institución', value: member?.institucion },
      { label: 'Rango', value: member?.rango },
    ]),
    mensajeAyuda: 'Si este estado no luce correcto, solicite una validación a la Hermandad.',
  };
};

const buildPensionService = (member, includeFinancial = false) => ({
  id: 'pension',
  tipo: 'pension',
  nombre: 'Pensión',
  estado: member?.pensionNumero || member?.codigoPension ? 'activo' : 'por_confirmar',
  estadoLabel: member?.pensionNumero || member?.codigoPension ? 'Registrada' : 'Por confirmar',
  resumen: member?.pensionNumero
    ? `Pensión ${member.pensionNumero}`
    : 'No encontramos el número de pensión.',
  prioridad: 'normal',
  actualizadoEn: dateOnly(member?.fechaUltimoDescuento),
  balanceTitulo: null,
  balanceLabel: null,
  montoTitulo: includeFinancial ? 'Pensión mensual' : null,
  montoLabel: includeFinancial ? money(member?.sueldo) : null,
  detalles: cleanDetails([
    { label: 'Número de pensión', value: member?.pensionNumero },
    { label: 'Código de pensión', value: member?.codigoPension },
    ...(includeFinancial ? [
      { label: 'Cuenta de depósito', value: maskAccount(member?.cuentaTransferencia) },
      { label: 'Último descuento', value: dateOnly(member?.fechaUltimoDescuento) },
    ] : []),
  ]),
  mensajeAyuda: 'La cuenta de depósito se muestra protegida por seguridad.',
});

const buildLoanServices = (loans) => {
  if (!loans.length) {
    return [{
      id: 'prestamos',
      tipo: 'prestamo',
      nombre: 'Préstamos',
      estado: 'no_registrado',
      estadoLabel: 'Sin préstamos activos',
      resumen: 'No encontramos préstamos activos asociados a su cuenta.',
      prioridad: 'neutral',
      actualizadoEn: null,
      balanceTitulo: null,
      balanceLabel: null,
      montoTitulo: null,
      montoLabel: null,
      detalles: [],
      mensajeAyuda: 'Los préstamos pagados o anulados no se muestran en esta pantalla.',
    }];
  }

  return loans.map((loan, index) => {
    const balance = loan.deudaNetaActual ?? loan.balance;
    const monthlyPayment = loan.cuotaMensual ?? loan.montoCuota;
    const pendingPayments = loan.cuotasPendientesBoucher ?? loan.cuotasPendientes;
    const name = loans.length === 1 ? 'Préstamo activo' : `Préstamo activo ${index + 1}`;

    return {
      id: `prestamo_${loan.prestamoId}`,
      tipo: 'prestamo',
      nombre: name,
      estado: 'activo',
      estadoLabel: loan.estadoDescripcion || 'Activo',
      resumen: loan.numero ? `Número de préstamo ${loan.numero}` : 'Préstamo registrado.',
      prioridad: 'normal',
      actualizadoEn: dateOnly(loan.fechaUltimoPago) || dateOnly(loan.fechaInicio),
      balanceTitulo: balance === null ? null : 'Balance pendiente',
      balanceLabel: money(balance),
      montoTitulo: monthlyPayment === null ? null : 'Cuota mensual',
      montoLabel: money(monthlyPayment),
      detalles: cleanDetails([
        { label: 'Monto original', value: money(loan.monto) },
        { label: 'Cuotas pendientes', value: pendingPayments },
        { label: 'Total de cuotas', value: loan.cantidadCuotas },
        { label: 'Próximo pago', value: dateOnly(loan.fechaProximaCuota) },
        { label: 'Fecha de inicio', value: dateOnly(loan.fechaInicio) },
      ]),
      mensajeAyuda: balance === null
        ? 'El préstamo está activo, pero la base no publicó un balance actualizado.'
        : 'El balance se consulta directamente en la base oficial de la Hermandad.',
    };
  });
};

const buildFuneralService = (payroll) => {
  if (payroll?.ambiguo) {
    return {
      id: 'plan_funerario',
      tipo: 'plan_funerario',
      nombre: 'Plan funerario',
      estado: 'por_confirmar',
      estadoLabel: 'Requiere validación',
      resumen: payroll.aviso,
      prioridad: 'media',
      actualizadoEn: null,
      balanceTitulo: null,
      balanceLabel: null,
      montoTitulo: null,
      montoLabel: null,
      detalles: [],
      mensajeAyuda: 'La Hermandad debe validar este registro antes de confirmar el plan.',
    };
  }

  const detail = payroll?.disponible ? findByCode(payroll.detalles || [], 'H60') : null;
  if (!detail) {
    return {
      id: 'plan_funerario',
      tipo: 'plan_funerario',
      nombre: 'Plan funerario',
      estado: 'no_identificado',
      estadoLabel: 'No identificado',
      resumen: 'No encontramos el descuento H60 en la última nómina disponible.',
      prioridad: 'neutral',
      actualizadoEn: null,
      balanceTitulo: null,
      balanceLabel: null,
      montoTitulo: null,
      montoLabel: null,
      detalles: cleanDetails([
        { label: 'Período consultado', value: payroll?.periodoLabel || payroll?.periodo },
      ]),
      mensajeAyuda: 'Esto no confirma que esté fuera del plan. La Hermandad puede validarlo.',
    };
  }

  return {
    id: 'plan_funerario',
    tipo: 'plan_funerario',
    nombre: 'Plan funerario',
    estado: 'activo',
    estadoLabel: 'Activo por nómina',
    resumen: 'Descuento H60 confirmado en la nómina oficial.',
    prioridad: 'normal',
    actualizadoEn: null,
    balanceTitulo: null,
    balanceLabel: null,
    montoTitulo: 'Cuota mensual',
    montoLabel: detail.montoLabel || payrollMoney(detail.monto),
    detalles: cleanDetails([
      { label: 'Período confirmado', value: payroll.periodoLabel || payroll.periodo },
      { label: 'Concepto', value: detail.concepto },
    ]),
    mensajeAyuda: 'La base actual no contiene cobertura ni dependientes del plan.',
  };
};

const serviceLabel = (estado) => ({
  activo: 'Activo',
  al_dia: 'Al día',
  pendiente: 'Pendiente',
  suspendido: 'Suspendido',
  vencido: 'Vencido',
  por_confirmar: 'Por confirmar',
  no_registrado: 'No registrado',
}[estado] || estado);

const priorityFor = (estado) => {
  if (['suspendido', 'vencido'].includes(estado)) return 'alta';
  if (['pendiente', 'por_confirmar'].includes(estado)) return 'media';
  return estado === 'no_registrado' ? 'neutral' : 'normal';
};

const buildAdditionalService = (row) => {
  const type = String(row.tipoServicio || '').toLowerCase();
  const isLoan = type.includes('prestamo') || type.includes('préstamo');
  const isFuneral = type.includes('funer');
  const customDetails = Object.entries(row.detalles || {}).map(([label, value]) => ({ label, value }));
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
    balanceTitulo: isLoan ? 'Balance pendiente' : 'Balance',
    balanceLabel: money(row.balance, row.moneda),
    montoTitulo: isLoan || isFuneral ? 'Cuota mensual' : 'Pago mensual',
    montoLabel: money(row.montoMensual, row.moneda),
    detalles: cleanDetails([
      { label: 'Referencia', value: row.numeroReferencia },
      { label: 'Fecha de inscripción', value: dateOnly(row.fechaInscripcion) },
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
  visibility.includeLoans = options.includeLoans ?? visibility.includeFinancial;
  visibility.exposeDiscounts = options.exposeDiscounts ?? visibility.includeDiscounts;

  const cedulaLimpia = strip(cedula);
  const member = await findMemberByCedula(cedulaLimpia);
  if (!member) {
    throw { statusCode: 404, message: 'No encontramos su perfil en la Hermandad.' };
  }

  const [additional, payroll, loans] = await Promise.all([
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
    visibility.includeLoans
      ? getActiveLoansBySocioId(member.id)
      : Promise.resolve([]),
  ]);

  const isAdditionalLoan = row => /prestamo|préstamo/.test(String(row.tipoServicio || '').toLowerCase());
  const isAdditionalFuneral = row => /funer/.test(String(row.tipoServicio || '').toLowerCase());
  const officialFuneral = payroll?.disponible
    ? findByCode(payroll.detalles || [], 'H60')
    : null;
  const hasAdditionalLoan = additional.some(isAdditionalLoan);
  const hasAdditionalFuneral = additional.some(isAdditionalFuneral);
  const visibleAdditional = additional.filter((row) => {
    if (loans.length && isAdditionalLoan(row)) return false;
    if (officialFuneral && isAdditionalFuneral(row)) return false;
    return true;
  }).sort((left, right) => {
    const rank = (row) => {
      if (isAdditionalLoan(row)) return 1;
      if (isAdditionalFuneral(row)) return 2;
      return 3;
    };
    return rank(left) - rank(right)
      || String(left.nombreServicio || '').localeCompare(String(right.nombreServicio || ''), 'es');
  });

  const servicios = [
    ...(visibility.includeServices ? [buildMembershipService(member)] : []),
    ...(visibility.includeLoans && (loans.length || !hasAdditionalLoan)
      ? buildLoanServices(loans)
      : []),
    ...(visibility.includeDiscounts && (officialFuneral || !hasAdditionalFuneral)
      ? [buildFuneralService(payroll)]
      : []),
    ...(visibility.includePension ? [buildPensionService(member, visibility.includeFinancial)] : []),
    ...visibleAdditional.map(buildAdditionalService),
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
    descuentos: visibility.exposeDiscounts ? payroll : null,
    servicios,
    aviso: 'Información consultada en los registros oficiales de la Hermandad.',
  };
};

module.exports = {
  buildFuneralService,
  buildLoanServices,
  buildMembershipService,
  getMyServiceStatus,
  memberState,
};
