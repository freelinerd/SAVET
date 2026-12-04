/**
 * Sistema de permisos RBAC con overrides individuales.
 *
 * Cada admin tiene:
 *   1. Un ROL predefinido con permisos base
 *   2. OVERRIDES individuales que agregan o quitan permisos del rol
 *
 * Permiso final = (permisos del rol) + (agregados) - (removidos)
 */

// ── Permisos disponibles en el sistema ───────────────────────────
const PERMISOS = {
  // Solicitudes
  VER_SOLICITUDES:       'ver_solicitudes',
  GESTIONAR_SOLICITUDES: 'gestionar_solicitudes',

  // Registros de miembros
  VER_REGISTROS:         'ver_registros',
  APROBAR_REGISTROS:     'aprobar_registros',

  // Emergencias SOS
  VER_EMERGENCIAS:       'ver_emergencias',
  RESOLVER_EMERGENCIAS:  'resolver_emergencias',

  // Telemedicina
  VER_TELEMEDICINA:      'ver_telemedicina',
  GESTIONAR_TELEMEDICINA:'gestionar_telemedicina',
  VER_EXPEDIENTES_MEDICOS: 'ver_expedientes_medicos',
  EDITAR_EXPEDIENTES_MEDICOS: 'editar_expedientes_medicos',
  REGISTRAR_CONSULTAS_MEDICAS: 'registrar_consultas_medicas',

  // Miembros
  VER_MIEMBROS:          'ver_miembros',
  VER_SERVICIOS_MIEMBROS:'ver_servicios_miembros',
  VER_PENSION_MIEMBROS:  'ver_pension_miembros',
  VER_DESCUENTOS_MIEMBROS:'ver_descuentos_miembros',
  VER_DATOS_FINANCIEROS_MIEMBROS: 'ver_datos_financieros_miembros',
  CREAR_ACCESOS_APP:     'crear_accesos_app',
  RESTABLECER_PIN_APP:   'restablecer_pin_app',
  CAMBIAR_ESTADO_ACCESOS_APP: 'cambiar_estado_accesos_app',
  GESTIONAR_ACCESOS:     'gestionar_accesos',
  EDITAR_MIEMBROS:       'editar_miembros',

  // Sistema (solo superadmin)
  VER_ADMINS:            'ver_admins',
  GESTIONAR_ADMINS:      'gestionar_admins',
  GESTIONAR_PERMISOS:    'gestionar_permisos',
  GESTIONAR_CATEGORIAS:  'gestionar_categorias',
  VER_LOGS:              'ver_logs',
};

const LEGACY_PERMISSION_EXPANSIONS = {
  gestionar_expedientes_medicos: [
    PERMISOS.EDITAR_EXPEDIENTES_MEDICOS,
    PERMISOS.REGISTRAR_CONSULTAS_MEDICAS,
  ],
  gestionar_accesos: [
    PERMISOS.CREAR_ACCESOS_APP,
    PERMISOS.RESTABLECER_PIN_APP,
    PERMISOS.CAMBIAR_ESTADO_ACCESOS_APP,
  ],
};

// Estos datos se mantienen exclusivamente bajo el superusuario por politica
// institucional, aunque se intente agregarlos como override a otro perfil.
const PERMISOS_SOLO_SUPERADMIN = new Set([
  PERMISOS.VER_DESCUENTOS_MIEMBROS,
  PERMISOS.VER_DATOS_FINANCIEROS_MIEMBROS,
]);

const expandLegacyPermissions = (permisos = []) =>
  permisos.flatMap(permiso => LEGACY_PERMISSION_EXPANSIONS[permiso] || permiso);

// ── Roles predefinidos con sus permisos base ──────────────────────
const ROLES = {
  superadmin: {
    label:       'Superadmin',
    descripcion: 'Acceso total sin restricciones',
    permisos:    Object.values(PERMISOS), // todos
  },
  coordinador_medico: {
    label:       'Coordinador Médico',
    descripcion: 'Solicitudes médicas, telemedicina y emergencias',
    permisos: [
      PERMISOS.VER_SOLICITUDES,
      PERMISOS.GESTIONAR_SOLICITUDES,
      PERMISOS.VER_EMERGENCIAS,
      PERMISOS.RESOLVER_EMERGENCIAS,
      PERMISOS.VER_TELEMEDICINA,
      PERMISOS.GESTIONAR_TELEMEDICINA,
      PERMISOS.VER_EXPEDIENTES_MEDICOS,
      PERMISOS.EDITAR_EXPEDIENTES_MEDICOS,
      PERMISOS.REGISTRAR_CONSULTAS_MEDICAS,
      PERMISOS.VER_MIEMBROS,
    ],
    departamento: 'Médico y Salud',
  },
  coordinador_legal: {
    label:       'Coordinador Legal',
    descripcion: 'Solicitudes legales y asesoría',
    permisos: [
      PERMISOS.VER_SOLICITUDES,
      PERMISOS.GESTIONAR_SOLICITUDES,
      PERMISOS.VER_MIEMBROS,
    ],
    departamento: 'Legal y Asesoría',
  },
  coordinador_administrativo: {
    label:       'Coordinador Administrativo',
    descripcion: 'Solicitudes administrativas y registro de miembros',
    permisos: [
      PERMISOS.VER_SOLICITUDES,
      PERMISOS.GESTIONAR_SOLICITUDES,
      PERMISOS.VER_REGISTROS,
      PERMISOS.APROBAR_REGISTROS,
      PERMISOS.VER_MIEMBROS,
      PERMISOS.VER_SERVICIOS_MIEMBROS,
      PERMISOS.CREAR_ACCESOS_APP,
      PERMISOS.RESTABLECER_PIN_APP,
      PERMISOS.CAMBIAR_ESTADO_ACCESOS_APP,
    ],
    departamento: 'Administrativo',
  },
  coordinador_beneficios: {
    label:       'Coordinador Beneficios',
    descripcion: 'Solicitudes de préstamos y pagos',
    permisos: [
      PERMISOS.VER_SOLICITUDES,
      PERMISOS.GESTIONAR_SOLICITUDES,
      PERMISOS.VER_MIEMBROS,
      PERMISOS.VER_SERVICIOS_MIEMBROS,
      PERMISOS.VER_PENSION_MIEMBROS,
    ],
    departamento: 'Beneficios y Pagos',
  },
  agente_atencion: {
    label:       'Agente de Atención',
    descripcion: 'Consulta miembros y crea cuentas digitales con asistencia',
    permisos: [
      PERMISOS.VER_MIEMBROS,
      PERMISOS.CREAR_ACCESOS_APP,
    ],
    departamento: 'Atención al Miembro',
  },
  recepcion_servicio: {
    label:       'Recepción y Servicio',
    descripcion: 'Recibe al veterano, consulta su ficha y crea su cuenta digital',
    permisos: [
      PERMISOS.VER_MIEMBROS,
      PERMISOS.CREAR_ACCESOS_APP,
    ],
    departamento: 'Recepción y Servicio',
  },
  soporte: {
    label:       'Soporte',
    descripcion: 'Solo lectura en todas las secciones',
    permisos: [
      PERMISOS.VER_SOLICITUDES,
      PERMISOS.VER_REGISTROS,
      PERMISOS.VER_EMERGENCIAS,
      PERMISOS.VER_TELEMEDICINA,
      PERMISOS.VER_MIEMBROS,
    ],
  },
};

/**
 * Calcula los permisos efectivos de un admin.
 * Combina el rol base con los overrides individuales.
 *
 * @param {string}   rol              - Rol del admin
 * @param {string[]} permisosAgregados  - Permisos extra sobre el rol
 * @param {string[]} permisosRemovidos  - Permisos quitados del rol
 * @returns {string[]} Lista de permisos efectivos
 */
const calcularPermisos = (rol, permisosAgregados = [], permisosRemovidos = []) => {
  if (rol === 'superadmin') return [...ROLES.superadmin.permisos];

  const base = ROLES[rol]?.permisos || [];
  const set  = new Set([...base, ...expandLegacyPermissions(permisosAgregados)]);
  expandLegacyPermissions(permisosRemovidos).forEach(p => set.delete(p));
  PERMISOS_SOLO_SUPERADMIN.forEach(permiso => set.delete(permiso));
  return [...set];
};

/**
 * Verifica si un admin tiene un permiso específico.
 */
const tienePermiso = (admin, permiso) => {
  if (!admin) return false;
  const efectivos = calcularPermisos(
    admin.rol,
    admin.permisosAgregados || [],
    admin.permisosRemovidos || [],
  );
  return efectivos.includes(permiso);
};

module.exports = {
  PERMISOS,
  ROLES,
  PERMISOS_SOLO_SUPERADMIN,
  calcularPermisos,
  tienePermiso,
};
