const { Op }         = require('sequelize');
const Request        = require('../models/Request');
const RequestHistory = require('../models/RequestHistory');
const Category       = require('../models/Category');
const { findMemberByCedula } = require('./member.service');
const { sequelize }  = require('../config/database');
const { QueryTypes } = require('sequelize');

/**
 * Crear solicitud.
 * El departamento se asigna AUTOMÁTICAMENTE desde la categoría.
 */
const createRequest = async (cedula, { categoriaId, descripcion }) => {
  const categoria = await Category.findByPk(parseInt(categoriaId));
  if (!categoria)        throw { statusCode: 404, message: 'Categoría no encontrada' };
  if (!categoria.activo) throw { statusCode: 400, message: 'Categoría no disponible' };

  const solicitud = await Request.create({
    cedulaUsuario: cedula,
    categoriaId:   parseInt(categoriaId),
    descripcion,
    departamento:  categoria.departamento, // asignación automática
  });

  await RequestHistory.create({
    solicitudId: solicitud.id,
    estado:      'pendiente',
    comentario:  'Solicitud recibida',
    cambiadoPor: cedula,
  });

  return getRequestById(solicitud.id);
};

/**
 * Obtener solicitudes con filtrado por rol:
 *
 * member      → solo las propias (por cédula)
 * admin/panel → filtradas por departamento asignado
 * superadmin  → todas sin restricción
 *
 * @param {object} user  - { rol, cedula?, departamento? }
 * @param {object} filters - { estado, departamento, cedula }
 */
const getRequests = async (user, filters = {}) => {
  const where = {};

  if (user.rol === 'member') {
    // Miembro de la app móvil — solo sus solicitudes
    where.cedulaUsuario = user.cedula;
  } else {
    // Panel admin — filtrar por departamento del admin
    // Si el admin tiene departamento asignado, solo ve ese departamento
    if (user.departamento) {
      where.departamento = user.departamento;
    }

    // Filtros adicionales desde query params
    if (filters.estado       && filters.estado !== '')       where.estado = filters.estado;
    if (!user.departamento && filters.departamento && filters.departamento !== '') {
      where.departamento = filters.departamento;
    }
    if (filters.cedula)       where.cedulaUsuario = filters.cedula;
  }

  const solicitudes = await Request.findAll({
    where,
    include: [
      { model: Category,       as: 'categoria', attributes: ['nombre', 'icono', 'departamento'] },
      { model: RequestHistory, as: 'historial',  order: [['created_at', 'ASC']] },
    ],
    order: [['created_at', 'DESC']],
    limit: 200,
  });

  // Enriquecer con datos del miembro desde la DB de la Hermandad
  const enriched = await Promise.all(solicitudes.map(async (s) => {
    const plain   = s.toJSON();
    const miembro = await findMemberByCedula(s.cedulaUsuario);
    return {
      ...plain,
      miembro: miembro
        ? { nombre: miembro.nombre, apellido: miembro.apellido, telefono: miembro.telefono }
        : null,
    };
  }));

  return enriched;
};

/**
 * Obtener solicitud por ID.
 */
const getRequestById = async (id) => {
  const solicitud = await Request.findByPk(id, {
    include: [
      { model: Category,       as: 'categoria', attributes: ['nombre', 'icono', 'departamento'] },
      { model: RequestHistory, as: 'historial',  order: [['created_at', 'ASC']] },
    ],
  });
  if (!solicitud) throw { statusCode: 404, message: 'Solicitud no encontrada' };

  const plain   = solicitud.toJSON();
  const miembro = await findMemberByCedula(solicitud.cedulaUsuario);
  return { ...plain, miembro };
};

/**
 * Cambiar estado — registra en historial con el código HVP del admin.
 */
const updateStatus = async (id, adminIdentifier, { estado, comentario }, adminDepartamento = null) => {
  const solicitud = await Request.findByPk(id);
  if (!solicitud) throw { statusCode: 404, message: 'Solicitud no encontrada' };
  if (adminDepartamento && solicitud.departamento !== adminDepartamento) {
    throw { statusCode: 403, message: 'No puede gestionar solicitudes de otro departamento' };
  }

  const estadosValidos = ['pendiente', 'en_proceso', 'completado', 'rechazado'];
  if (!estadosValidos.includes(estado)) {
    throw { statusCode: 400, message: `Estado inválido. Opciones: ${estadosValidos.join(', ')}` };
  }

  await solicitud.update({
    estado,
    comentarioAdmin: comentario || '',
    atendidaPor:     adminIdentifier,
  });

  await RequestHistory.create({
    solicitudId: solicitud.id,
    estado,
    comentario:  comentario || '',
    cambiadoPor: adminIdentifier,
  });

  return getRequestById(id);
};

/**
 * Estadísticas del dashboard.
 * Si el admin tiene departamento, solo muestra stats de ese departamento.
 */
const getStats = async (adminDepartamento = null) => {
  const whereClause = adminDepartamento
    ? 'WHERE departamento = :departamento'
    : '';
  const solicitudesTable = sequelize.getDialect() === 'mssql'
    ? '[App_Solicitudes]'
    : '"App_Solicitudes"';

  const [totales, porEstado, porDepartamento] = await Promise.all([
    Request.count({ where: adminDepartamento ? { departamento: adminDepartamento } : {} }),
    sequelize.query(
      `SELECT estado, COUNT(*) AS total FROM ${solicitudesTable} ${whereClause} GROUP BY estado`,
      { replacements: { departamento: adminDepartamento }, type: QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT departamento, COUNT(*) AS total FROM ${solicitudesTable} ${whereClause} GROUP BY departamento`,
      { replacements: { departamento: adminDepartamento }, type: QueryTypes.SELECT }
    ),
  ]);

  const recientesRows = await Request.findAll({
    where: adminDepartamento ? { departamento: adminDepartamento } : {},
    include: [{ model: Category, as: 'categoria', attributes: ['nombre'] }],
    order:   [['created_at', 'DESC']],
    limit:   5,
  });
  const recientes = await Promise.all(recientesRows.map(async (solicitud) => {
    const plain = solicitud.toJSON();
    const miembro = await findMemberByCedula(solicitud.cedulaUsuario);
    return {
      ...plain,
      miembro: miembro
        ? { nombre: miembro.nombre, apellido: miembro.apellido, telefono: miembro.telefono }
        : null,
    };
  }));

  const pendientes = porEstado.find(e => e.estado === 'pendiente')?.total || 0;

  return { totales, pendientes, porEstado, porDepartamento, recientes };
};

module.exports = { createRequest, getRequests, getRequestById, updateStatus, getStats };
