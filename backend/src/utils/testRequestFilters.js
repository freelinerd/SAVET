const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const { Op } = require('sequelize');
const { choiceCondition, readChoices, whereChoices } = require('./queryChoices');

function mockRequests() {
  const calls = [];
  const mocks = {
    '../models/request': { findAll: async options => { calls.push(options); return []; } },
    '../models/RequestHistory': {},
    '../models/category': {},
    './member.service': {},
    '../config/database': {},
    '../utils/queryChoices': { whereChoices },
  };
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../services/request.service'), 'utf8'), {
    module,
    require: name => mocks[name] ?? require(name),
  });
  return { getRequests: module.exports.getRequests, calls };
}

test('applies selected statuses and departments before the request limit', async () => {
  const { getRequests, calls } = mockRequests();
  await getRequests({ rol: 'superadmin' }, {
    estado: ['pendiente', 'completado', 'pendiente'],
    departamento: ['Legal', 'Soporte'],
  });
  const { where, limit } = calls[0];
  assert.deepEqual(Array.from(where.estado[Op.in]), ['pendiente', 'completado']);
  assert.deepEqual(Array.from(where.departamento[Op.in]), ['Legal', 'Soporte']);
  assert.equal(limit, 200);
});

test('multiple department choices cannot expand the assigned department', async () => {
  const { getRequests, calls } = mockRequests();
  await getRequests({ rol: 'coordinador', departamento: 'Legal' }, {
    estado: 'pendiente',
    departamento: ['Soporte', 'Legal'],
  });
  assert.equal(calls[0].where.departamento, 'Legal');
  assert.equal(calls[0].where.estado, 'pendiente');
});

test('leaves filters unset when cleared and rejects malformed choices', async () => {
  const { getRequests, calls } = mockRequests();
  await getRequests({ rol: 'superadmin' }, { estado: [] });
  assert.equal(Object.keys(calls[0].where).length, 0);
  await assert.rejects(getRequests({ rol: 'superadmin' }, { estado: [{ activo: true }] }), { statusCode: 400 });
  assert.equal(calls.length, 1);
});

test('shares compatible choice conditions across admin lists', () => {
  assert.deepEqual(readChoices([' medica ', 'vial', 'medica', '']), ['medica', 'vial']);
  assert.equal(choiceCondition([false]), false);
  assert.deepEqual(choiceCondition([true, false])[Op.in], [true, false]);
  const where = whereChoices({ entidad: ['Solicitud', 'Emergencia'], accion: 'solicitud.estado' }, 'entidad', 'accion');
  assert.deepEqual(where.entidad[Op.in], ['Solicitud', 'Emergencia']);
  assert.equal(where.accion, 'solicitud.estado');
});
