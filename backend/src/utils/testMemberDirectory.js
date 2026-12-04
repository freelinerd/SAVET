const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../services/member.service'), 'utf8');

function mockDirectory(dev, rows = []) {
  const connections = [];
  const calls = [];
  const db = name => ({
    query: async (sql, options) => {
      connections.push(name);
      calls.push({ sql, ...options });
      return rows;
    },
  });
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module,
    process: { env: { DEV_MODE: String(dev) } },
    require: name => name === '../config/database'
      ? { sequelize: db('app'), hermandadSequelize: db('hermandad') }
      : require(name),
  });
  return { ...module.exports, calls, connections };
}

test('directory lists a bounded page from the authoritative production connection', async () => {
  const rows = Array.from({ length: 26 }, (_, id) => ({ id }));
  const { listMembers, connections, calls } = mockDirectory(false, rows);
  const page = await listMembers({ offset: '25' });
  assert.deepEqual(connections, ['hermandad']);
  assert.equal(page.offset, 25);
  assert.equal(page.members.length, 25);
  assert.equal(page.hasMore, true);
  assert.equal(calls[0].replacements.limit, 26);
  assert.match(calls[0].sql, /FechaFallecido IS NULL/);
  assert.match(calls[0].sql, /EXISTS \(SELECT 1 FROM \[Pensionado\]\.\[SocioPensionado\]/);
  assert.match(calls[0].sql, /ORDER BY m.Apellidos ASC, m.Nombres ASC, m.SocioID ASC/);
  assert.match(calls[0].sql, /FETCH NEXT :limit ROWS ONLY/);
});

test('complete cedulas are exact matches in either format', async () => {
  const { listMembers, calls } = mockDirectory(false);
  await listMembers({ query: '000-1234567-8' });
  assert.match(calls[0].sql, /m.Cedula11Digitos = :cedula/);
  assert.match(calls[0].sql, /m.Identificacion IN \(:cedula, :formattedCedula\)/);
  assert.doesNotMatch(calls[0].sql, /LIKE|CONCAT/);
  assert.equal(calls[0].replacements.cedula, '00012345678');
  assert.equal(calls[0].replacements.formattedCedula, '000-1234567-8');
});

test('development uses the test directory and handles names and literal wildcard characters', async () => {
  const { listMembers, connections, calls } = mockDirectory(true);
  const page = await listMembers({ query: "Ana% O'Neil_[", field: 'nombre', sort: 'desc', limit: '900' });
  assert.deepEqual(connections, ['app']);
  assert.equal(page.limit, 50);
  assert.equal(page.hasMore, false);
  assert.match(calls[0].sql, /CONCAT\(m.nombre, ' ', m.apellido\) ILIKE :q ESCAPE '!'/);
  assert.match(calls[0].sql, /ORDER BY m.apellido DESC, m.nombre DESC, m.id DESC/);
  assert.match(calls[0].sql, /LIMIT :limit OFFSET :offset/);
  assert.equal(calls[0].replacements.q, "%Ana!% O'Neil!_![%");
  assert.doesNotMatch(calls[0].sql, /O'Neil/);
});

test('an unusable cedula query does not fetch a directory page', async () => {
  const { listMembers, calls } = mockDirectory(false);
  const page = await listMembers({ query: 'no es una cedula', field: 'cedula' });
  assert.equal(page.members.length, 0);
  assert.equal(calls.length, 0);
});

test('directory combines independent column filters without interpolating values', async () => {
  const { listMembers, listMemberKeys, readDirectoryFilters, calls } = mockDirectory(false);
  const options = readDirectoryFilters({ q: 'Ana', cedula: '000-1234567-8', afiliado: 'AA-12' });
  await listMembers(options);
  assert.match(calls[0].sql, /\) AND \(.*:cedula1.+\) AND \(.*:q2/);
  assert.equal(calls[0].replacements.cedula1, '00012345678');
  assert.equal(calls[0].replacements.q2, '%AA-12%');
  await listMemberKeys(options);
  assert.doesNotMatch(calls[1].sql, /FETCH NEXT|AS telefono/);
  assert.equal(readDirectoryFilters({ nombre: ['Ana', 'Maria'] }), null);
});

test('select values are exact while the general search remains partial', async () => {
  for (const dev of [true, false]) {
    const { readDirectoryFilters, listMembers, calls } = mockDirectory(dev);
    await listMembers(readDirectoryFilters({
      q: 'Ana', exactColumns: '1', nombre: 'Ana Ramos', afiliado: 'AF-1', telefono: '809-555-0001',
    }));
    const { sql, replacements } = calls[0];
    assert.match(sql, /I?LIKE :q ESCAPE '!'/);
    for (const suffix of ['1', '2', '3']) assert.match(sql, new RegExp(`= LOWER\\(:q${suffix}\\)`));
    assert.equal(replacements.q, '%Ana%');
    assert.equal(replacements.q1, 'AF-1');
    assert.equal(replacements.q2, 'Ana Ramos');
    assert.equal(replacements.q3, '809-555-0001');
  }
});

test('medical status is applied before paging protected patient data', async () => {
  const routes = {};
  const route = { get(path, guard, handler) { routes[path] = { guard, handler }; }, post() {}, put() {}, use() {} };
  const validation = new Proxy(() => validation, { get: () => validation });
  const keys = [
    { id: 1, cedula: '00000000001' }, { id: 2, cedula: '00000000002' },
    { id: 3, cedula: '00000000003' }, { id: 4, cedula: '00000000004' },
  ];
  const lookups = [];
  const service = {
    readDirectoryFilters: () => ({ query: 'Ana', filters: { afiliado: 'QA' }, offset: 1, limit: 1, sort: 'asc' }),
    listMemberKeys: async options => { lookups.push(options); return keys; },
    listMembers: async options => {
      lookups.push(options);
      return { members: options.memberIds
        ? keys.filter(row => options.memberIds.includes(row.id))
        : keys.slice(options.offset, options.offset + options.limit), limit: options.limit };
    },
  };
  const guard = permission => permission;
  const dependencies = {
    express: { Router: () => route },
    'express-validator': { body: validation },
    '../models/MedicalRecord': { findAll: async () => [keys[0], keys[2]] },
    '../models/MedicalEncounter': {},
    '../models/AppAuth': {},
    '../services/member.service': service,
    '../middleware/admin.middleware': { requirePermiso: guard },
    '../utils/permisos': { PERMISOS: { VER_EXPEDIENTES_MEDICOS: 'ver_expedientes_medicos' } },
    '../utils/realtime': {},
    '../utils/audit': {},
    '../utils/queryChoices': require('./queryChoices'),
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../routes/medical.routes'), 'utf8'), {
    module: { exports: {} },
    require: name => dependencies[name] ?? require(name),
  });
  const { handler, guard: permission } = routes['/directory'];
  assert.equal(permission, 'ver_expedientes_medicos');
  const res = { status: () => res, json: data => data };
  const run = status => handler({ query: { expediente: status } }, res, error => { throw error; });
  const withRecord = await run('con');
  assert.equal(withRecord.data.members[0].id, 3);
  assert.equal(withRecord.data.members[0].tieneExpediente, true);
  assert.equal(withRecord.data.hasMore, false);
  assert.equal(lookups[0].filters.afiliado, 'QA');
  assert.equal(lookups[1].memberIds.join(','), '3');

  const withoutRecord = await run('sin');
  assert.equal(withoutRecord.data.members[0].id, 4);
  assert.equal(withoutRecord.data.members[0].tieneExpediente, false);
  const both = await run(['con', 'sin']);
  assert.equal(both.data.members[0].id, 2);
  assert.equal(lookups.at(-1).memberIds, undefined);
  assert.equal((await run('invalid')).ok, false);
});

test('account filtering can read a veteran rank without including financial fields', async () => {
  const { listAccessIdentities, calls } = mockDirectory(false, [{ cedula: '00000000001', rango: 'Capitana' }]);
  const identities = await listAccessIdentities(['00000000001']);
  assert.equal(identities.get('00000000001').rango, 'Capitana');
  assert.match(calls[0].sql, /Cedula11Digitos IN \(:cedulas\)/);
  assert.doesNotMatch(calls[0].sql, /Sueldo|CuentaTransferencia/);
  assert.equal(calls[0].replacements.cedulas[0], '00000000001');
});
