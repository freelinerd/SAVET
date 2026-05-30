const AppAuth = require('../models/AppAuth');
const Request = require('../models/Request');
const RequestHistory = require('../models/RequestHistory');
const Category = require('../models/Category');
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

const officialProfile = (member, canViewFinancialData = false) => {
  if (!member) return null;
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
    pensionNumero: member.pensionNumero || null,
    codigoPension: member.codigoPension || null,
  };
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

const digitalAccount = (auth) => {
  if (!auth) return null;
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
      pensionNumero: auth.pensionNumero || null,
      codigoPension: auth.codigoPension || null,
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
    member && canView('servicios')
      ? serviceStatus.getMyServiceStatus(cedulaLimpia)
      : Promise.resolve({ servicios: [], actualizadoEn: new Date().toISOString() }),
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
      datosFinancieros: canView('datosFinancieros'),
      solicitudes: canView('solicitudes'),
      emergencias: canView('emergencias'),
      telemedicina: canView('telemedicina'),
      registros: canView('registros'),
    },
    miembro: officialProfile(member, canView('datosFinancieros')),
    cuentaDigital: digitalAccount(auth),
    servicios: servicios.servicios || [],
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
    },
  };
};

module.exports = { getMemberDossier };
