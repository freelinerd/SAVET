const crypto = require('crypto');
const { Op } = require('sequelize');
const AdminUser = require('../models/AdminUser');

const ROLE_PREFIX = {
  superadmin: 'SA',
  coordinador_medico: 'MED',
  coordinador_legal: 'LEG',
  coordinador_administrativo: 'ADM',
  coordinador_beneficios: 'BEN',
  agente_atencion: 'AGE',
  recepcion_servicio: 'REC',
  soporte: 'SOP',
};

const normalizeToken = (value = '') =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();

const initialsFromName = (nombre = '', apellido = '') => {
  const first = normalizeToken(nombre).charAt(0) || 'X';
  const last = normalizeToken(apellido).charAt(0) || 'X';
  return `${first}${last}`;
};

const normalizeCodigoHVP = (codigo = '') => {
  const raw = normalizeToken(codigo);
  if (!raw) return '';
  return raw.startsWith('HVP') ? raw : `HVP${raw}`;
};

const codigoHVPCandidates = (codigo = '') => {
  const canonical = normalizeCodigoHVP(codigo);
  if (!canonical.startsWith('HVP') || canonical.length <= 3) return [];
  return [...new Set([canonical, `HVP-${canonical.slice(3)}`])];
};

const findAdminByCodigo = async (codigo = '') => {
  const candidates = codigoHVPCandidates(codigo);
  if (!candidates.length) return null;
  return AdminUser.findOne({
    where: { codigoHVP: { [Op.in]: candidates } },
  });
};

const generateCodigoHVP = async ({ nombre, apellido, rol, departamento } = {}) => {
  const rolePrefix = ROLE_PREFIX[rol] || normalizeToken(departamento).slice(0, 3) || 'USR';
  const initials = initialsFromName(nombre, apellido);
  const base = `HVP${rolePrefix}${initials}`.slice(0, 15);

  const existing = await AdminUser.findAll({
    attributes: ['codigoHVP'],
    where: { codigoHVP: { [Op.like]: `${base}%` } },
    order: [['codigo_hvp', 'DESC']],
  });

  const used = new Set(existing.map(a => a.codigoHVP));
  for (let i = 1; i <= 999; i += 1) {
    const candidate = `${base}${String(i).padStart(3, '0')}`;
    if (!used.has(candidate)) return candidate;
  }

  return `HVP${rolePrefix}${crypto.randomBytes(3).toString('hex').toUpperCase()}`.slice(0, 20);
};

const generateTemporaryPassword = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return `HVP-${suffix}`;
};

module.exports = {
  generateCodigoHVP,
  generateTemporaryPassword,
  normalizeCodigoHVP,
  codigoHVPCandidates,
  findAdminByCodigo,
};
