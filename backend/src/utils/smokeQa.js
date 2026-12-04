const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const path = require('node:path');
const { readQaConfig, QA_VIEW_USER } = require('../config/qa');

async function smoke() {
  const qa = readQaConfig();
  assert.ok(qa, 'Este smoke test necesita una base desechable de QA');
  const root = path.resolve(__dirname, '../..');
  // Only run the write portion against the disposable CI database.
  assert.equal(new URL(process.env.DATABASE_URL).hostname, '127.0.0.1');
  assert.equal(new URL(process.env.DATABASE_URL).username, 'qa_ci');
  const port = 3099;
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['server.js'], {
    cwd: root, stdio: 'inherit', env: { ...process.env, PORT: String(port) },
  });
  const closed = once(server, 'close');
  const get = (uri, headers) => fetch(base + uri, { headers, signal: AbortSignal.timeout(4000) });
  const post = (uri, data, headers) => fetch(base + uri, {
    method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json', ...headers }, signal: AbortSignal.timeout(4000),
  });
  try {
    let health;
    for (let retries = 0; retries < 60 && server.exitCode === null; retries++) {
      health = await get('/api/health').catch(() => null);
      if (health?.ok) break;
      await delay(500);
    }
    assert.equal(health?.status, 200, 'El servicio de QA debe iniciar');
    assert.equal((await get('/admin/')).status, 401);
    assert.equal((await get('/api/admin/members')).status, 401);
    assert.equal((await get('/socket.io/?EIO=4&transport=polling')).status, 403);

    const authorization = `Basic ${Buffer.from(`${QA_VIEW_USER}:${qa.viewPassword}`).toString('base64')}`;
    const panel = await get('/admin/', { authorization });
    assert.equal(panel.status, 200);
    assert.match(await panel.text(), /Hermandad de Veteranos/i);
    const cookie = panel.headers.get('set-cookie')?.split(';')[0];
    assert.match(cookie, /^__Host-savet_qa=/);
    assert.equal((await get('/socket.io/?EIO=4&transport=polling', { cookie })).status, 200);

    const login = await post('/api/admin/auth/login', {
      codigoHVP: 'HVPQAADMIN', password: qa.initialAdminPassword,
    }, { cookie });
    assert.equal(login.status, 200);
    const session = (await login.json()).data;
    assert.equal(session.admin.debecambiarPassword, true);
    const change = await post('/api/admin/auth/cambiar-password', {
      passwordActual: qa.initialAdminPassword, nuevaPassword: randomBytes(24).toString('base64url'),
    }, { cookie, authorization: `Bearer ${session.token}` });
    assert.equal(change.status, 200);
    const token = (await change.json()).data.token;
    const headers = { cookie, authorization: `Bearer ${token}` };
    const directory = await get('/api/admin/members?nombre=Veteran', headers);
    assert.equal(directory.status, 200);
    assert.equal((await directory.json()).data.members.length, 2);
    const stats = await get('/api/admin/requests/stats', headers);
    assert.equal(stats.status, 200);
    const recent = (await stats.json()).data.recientes;
    assert.equal(recent.length, 2);
    console.log('QA smoke: acceso, WebSocket, HVP y datos sinteticos verificados.');
  } finally {
    server.kill();
    await closed;
  }
}

smoke().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
