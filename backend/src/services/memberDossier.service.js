const AppAuth = require('../models/AppAuth');
const Request = require('../models/request');
const RequestHistory = require('../models/RequestHistory');
const Category = require('../models/category');
const Emergencia = require('../models/Emergencia');
const Telemedicina = require('../models/Telemedicina');
const RegistroSolicitud = require('../models/RegistroSolicitud');
const { findMemberByCedula } = require('./member.service');
const serviceStatus = require('./serviceStatus.service');
const { strip, format } = require('../utils/cedula');

const maskAccount = (value) => {
  if (!value) return null;
  const raw = String(value).replace(/\s/g, '');
  if (raw.length <= 4) return raw;
  return `Terminada en ${raw.slice(-4)}`;
};

const officialProfile = (member, options = {}) => {
  if (!member) return null;
  const { canViewPension = false, canViewFinancialData = false } = options;
  const profile = {
    id: member.id,
    cedula: format(member.cedula),
    noAfiliado: member.noAfiliado || null,
    nombre: member.nombre || '',
    apellido: member.apellido || '',
    telefono: member.telefono || null,
    telefono2: member.telefono2 || null,
    email: member.email || null,
    fechaNacimiento: member.fechaNacimiento || null,
    fechaIngreso: member.fechaIngreso || null,
    direccion: member.direccion || null,
    institucionOrigen: member.institucionOrigen || member.institucion || null,
    rango: member.rango || null,
  };
  if (canViewPension) {
    profile.pensionNumero = member.pensionNumero || null;
    profile.codigoPension = member.codigoPension || null;
  }
  if (!canViewFinancialData) return profile;
  return {
    ...profile,
    cuentaTransferencia: maskAccount(member.cuentaTransferencia),
    sueldo: member.sueldo ?? null,
    ahorroMensual: member.ahorroMensual ?? null,
    aporteMensual: member.aporteMensual ?? null,
    fechaPrimerDescuento: member.fechaPrimerDescuento || null,
    fechaUltimoDescuento: member.fechaUltimoDescuento || null,
  };
};

const digitalAccount = (auth, options = {}) => {
  if (!auth) return null;
  const { canViewPension = false } = options;
  return {
    id: auth.id,
    cedula: format(auth.cedula),
    rol: auth.rol,
    activo: auth.activo,
    origenRegistro: auth.origenRegistro,
    ultimoAcceso: auth.ultimoAcceso,
    creadoEn: auth.created_at,
    actualizadoEn: auth.updated_at,
    perfilLocal: {
      nombre: auth.nombre || null,
      apellido: auth.apellido || null,
      telefono: auth.telefono || null,
      telefono2: auth.telefono2 || null,
      email: auth.email || null,
      noAfiliado: auth.noAfiliado || null,
      rango: auth.rango || null,
      institucionOrigen: auth.institucionOrigen || null,
      ...(canViewPension ? {
        pensionNumero: auth.pensionNumero || null,
        codigoPension: auth.codigoPension || null,
      } : {}),
    },
  };
};

const requestRecord = (row) => ({
  id: row.id,
  categoria: row.categoria?.nombre || null,
  departamento: row.departamento,
  descripcion: row.descripcion,
  estado: row.estado,
  prioridad: row.prioridad,
  comentarioAdmin: row.comentarioAdmin || null,
  atendidaPor: row.atendidaPor || null,
  creadaEn: row.created_at,
  actualizadaEn: row.updated_at,
  historial: (row.historial || []).map((item) => ({
    estado: item.estado,
    comentario: item.comentario || null,
    cambiadoPor: item.cambiadoPor || null,
    creadaEn: item.created_at,
  })),
});

const emergencyRecord = (row) => ({
  id: row.id,
  estado: row.estado,
  latitud: row.latitud,
  longitud: row.longitud,
  urlMapa: row.urlMapa,
  notasResolucion: row.notasResolucion || null,
  atendidaPor: row.atendidaPor || null,
  creadaEn: row.created_at,
  resueltaEn: row.resueltaEn || null,
});

const telemedicineRecord = (row) => ({
  id: row.id,
  tipoConsulta: row.tipoConsulta,
  descripcion: row.descripcion,
  fechaDeseada: row.fechaDeseada,
  fechaConfirmada: row.fechaConfirmada || null,
  horaConfirmada: row.horaConfirmada || null,
  estado: row.estado,
  medicoAsignado: row.medicoAsignado || null,
  notasMedico: row.notasMedico || null,
  atendidaPor: row.atendidaPor || null,
  creadaEn: row.created_at,
  actualizadaEn: row.updated_at,
});

const registrationRecord = (row) => ({
  id: row.id,
  estado: row.estado,
  revisadaPor: row.revisadaPor || null,
  motivoRechazo: row.motivoRechazo || null,
  revisadaEn: row.revisadaEn || null,
  creadaEn: row.created_at,
});

const getMemberDossier = async (cedula, visibility = {}) => {
  const cedulaLimpia = strip(cedula);
  const member = await findMemberByCedula(cedulaLimpia);
  const canView = key => Boolean(visibility[key]);

  const [
    auth,
    solicitudes,
    emergencias,
    telemedicina,
    registros,
    servicios,
  ] = await Promise.all([
    AppAuth.findOne({ where: { cedula: cedulaLimpia } }),
    canView('solicitudes') ? Request.findAll({
      where: {
        cedulaUsuario: cedulaLimpia,
        ...(visibility.solicitudesDepartamento
          ? { departamento: visibility.solicitudesDepartamento }
          : {}),
      },
      include: [
        { model: Category, as: 'categoria', attributes: ['nombre'] },
        {
          model: RequestHistory,
          as: 'historial',
          attributes: ['estado', 'comentario', 'cambiadoPor', 'created_at'],
        },
      ],
      order: [['created_at', 'DESC']],
    }) : Promise.resolve([]),
    canView('emergencias') ? Emergencia.findAll({
      where: { cedulaUsuario: cedulaLimpia },
      order: [['created_at', 'DESC']],
    }) : Promise.resolve([]),
    canView('telemedicina') ? Telemedicina.findAll({
      where: { cedulaUsuario: cedulaLimpia },
      order: [['created_at', 'DESC']],
    }) : Promise.resolve([]),
    canView('registros') ? RegistroSolicitud.findAll({
      where: { cedula: cedulaLimpia },
      order: [['created_at', 'DESC']],
    }) : Promise.resolve([]),
    member && (
      canView('servicios')
      || canView('pension')
      || canView('descuentos')
      || canView('datosFinancieros')
    )
      ? serviceStatus.getMyServiceStatus(cedulaLimpia, {
        includeServices: canView('servicios'),
        includePension: canView('pension'),
        includeDiscounts: canView('descuentos'),
        includeFinancial: canView('datosFinancieros'),
        includeLoans: canView('datosFinancieros'),
        exposeDiscounts: canView('descuentos'),
      })
      : Promise.resolve({ servicios: [], descuentos: null, actualizadoEn: new Date().toISOString() }),
  ]);

  return {
    cedula: format(cedulaLimpia),
    enHermandad: member !== null,
    tieneAccesoApp: auth !== null,
    activoApp: auth?.activo ?? null,
    rolApp: auth?.rol || null,
    consultadoEn: new Date().toISOString(),
    visibilidad: {
      servicios: canView('servicios'),
      pension: canView('pension'),
      descuentos: canView('descuentos'),
      datosFinancieros: canView('datosFinancieros'),
      solicitudes: canView('solicitudes'),
      emergencias: canView('emergencias'),
      telemedicina: canView('telemedicina'),
      registros: canView('registros'),
    },
    miembro: officialProfile(member, {
      canViewPension: canView('pension'),
      canViewFinancialData: canView('datosFinancieros'),
    }),
    cuentaDigital: digitalAccount(auth, { canViewPension: canView('pension') }),
    servicios: servicios.servicios || [],
    descuentos: servicios.descuentos || null,
    actividad: {
      solicitudes: solicitudes.map(requestRecord),
      emergencias: emergencias.map(emergencyRecord),
      telemedicina: telemedicina.map(telemedicineRecord),
      registros: registros.map(registrationRecord),
    },
    resumen: {
      solicitudes: solicitudes.length,
      emergencias: emergencias.length,
      telemedicina: telemedicina.length,
      registros: registros.length,
      servicios: (servicios.servicios || []).length,
      descuentos: servicios.descuentos?.detalles?.length || 0,
    },
  };
};

module.exports = { getMemberDossier };
