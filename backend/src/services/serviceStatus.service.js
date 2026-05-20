const { Op } = require('sequelize');
const { findMemberByCedula } = require('./member.service');
const AppServiceSubscription = require('../models/AppServiceSubscription');
const { strip, format } = require('../utils/cedula');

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

const buildCooperativaService = (member) => ({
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
  montoTitulo: member?.ahorroMensual ? 'Ahorro mensual' : 'Aporte mensual',
  montoLabel: money(member?.ahorroMensual) || money(member?.aporteMensual),
  detalles: cleanDetails([
    { label: 'No. de afiliado', value: member?.noAfiliado },
    { label: 'Fecha de ingreso', value: dateOnly(member?.fechaIngreso) },
    { label: 'Aporte mensual', value: money(member?.aporteMensual) },
    { label: 'Ultimo descuento', value: dateOnly(member?.fechaUltimoDescuento) },
  ]),
  mensajeAyuda: 'Si algun dato no luce correcto, contacte a la Hermandad para validarlo.',
});

const buildPensionService = (member) => ({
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
  montoTitulo: 'Pension mensual',
  montoLabel: money(member?.sueldo),
  detalles: cleanDetails([
    { label: 'No. de pension', value: member?.pensionNumero },
    { label: 'Codigo de pension', value: member?.codigoPension },
    { label: 'Cuenta de deposito', value: maskAccount(member?.cuentaTransferencia) },
    { label: 'Primer descuento', value: dateOnly(member?.fechaPrimerDescuento) },
    { label: 'Ultimo descuento', value: dateOnly(member?.fechaUltimoDescuento) },
  ]),
  mensajeAyuda: 'La cuenta se muestra protegida por seguridad.',
});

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

const getMyServiceStatus = async (cedula) => {
  const cedulaLimpia = strip(cedula);
  const member = await findMemberByCedula(cedulaLimpia);

  if (!member) {
    throw { statusCode: 404, message: 'No encontramos su perfil en la Hermandad.' };
  }

  const additional = await AppServiceSubscription.findAll({
    where: {
      cedula: { [Op.in]: [cedulaLimpia, format(cedulaLimpia)] },
      visibleMobile: true,
    },
    order: [['nombreServicio', 'ASC']],
  });

  const servicios = [
    buildCooperativaService(member),
    buildPensionService(member),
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
    servicios,
    aviso: 'Estos datos son informativos. Para una certificacion oficial contacte a la Hermandad.',
  };
};

module.exports = { getMyServiceStatus };
