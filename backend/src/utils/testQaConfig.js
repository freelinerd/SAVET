const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createQaAccess, qaPostgresOptions, QA_VIEW_USER, readQaConfig } = require('../config/qa');

const env = {
  QA_MODE: 'true', DEV_MODE: 'true', NODE_ENV: 'production', SMS_PROVIDER: 'disabled',
  DATABASE_URL: 'postgres://qa:fake@localhost/savet_qa',
  QA_VIEW_PASSWORD: 'fixture-demo-gate-with-long-value',
  QA_ADMIN_PASSWORD: 'fixture-hvp-password-with-long-value',
  JWT_SECRET: 'fixture-auth-signing-key-with-long-value',
};

test('QA does not change startup unless enabled explicitly', () => {
  assert.equal(readQaConfig({ DEV_MODE: 'false' }), null);
  assert.ok(readQaConfig(env));
});

test('QA refuses non-isolated database and unsafe runtime settings', () => {
  for (const overrides of [
    { DATABASE_URL: 'postgres://qa:fake@localhost/savet' },
    { DATABASE_URL: 'mssql://qa:fake@localhost/savet_qa' },
    { DATABASE_URL: 'not a URL' },
    { DEV_MODE: 'false' }, { SMS_PROVIDER: 'twilio' }, { NODE_ENV: 'development' },
    { QA_VIEW_PASSWORD: 'short' }, { QA_ADMIN_PASSWORD: env.QA_VIEW_PASSWORD },
  ]) assert.throws(() => readQaConfig({ ...env, ...overrides }));
});

test('hosted QA verifies Postgres TLS and plaintext is restricted to loopback', () => {
  const hosted = { ...env, DATABASE_URL: 'postgresql://qa:p%40ss@qa.example.invalid/savet_qa?sslmode=require&channel_binding=require' };
  const options = qaPostgresOptions(hosted);
  assert.equal(options.host, 'qa.example.invalid');
  assert.equal(options.database, 'savet_qa');
  assert.equal(options.password, 'p@ss');
  assert.deepEqual(options.dialectOptions.ssl, { require: true, rejectUnauthorized: true });
  assert.equal(qaPostgresOptions({ ...env, QA_DATABASE_PRIVATE: 'true' }).dialectOptions.ssl, false);
  assert.throws(() => qaPostgresOptions({ ...hosted, QA_DATABASE_PRIVATE: 'true' }), /local/);
  assert.throws(() => qaPostgresOptions({ ...hosted, DATABASE_URL: hosted.DATABASE_URL.replace('require', 'disable') }), /TLS/);
  assert.equal(qaPostgresOptions({}), null);
});

test('gate accepts its own cookie alongside the HVP authorization header', () => {
  const access = createQaAccess(env.QA_VIEW_PASSWORD);
  const headers = { authorization: `Basic ${Buffer.from(QA_VIEW_USER + ':' + env.QA_VIEW_PASSWORD).toString('base64')}` };
  assert.equal(access.allows({ headers }), true);
  assert.equal(access.allows({ headers: { authorization: 'Bearer hvp-token' } }), false);
  let cookie;
  const res = { set: () => res, cookie: (name, value, options) => {
    assert.equal(options.secure, true);
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, 'strict');
    cookie = `${name}=${value}`;
  } };
  access.middleware({ headers, method: 'GET', path: '/admin/' }, res, () => {});
  assert.ok(cookie);
  assert.equal(access.allows({ headers: { authorization: 'Bearer hvp-token', cookie } }), true);
  assert.equal(access.allows({ headers: { cookie: cookie + 'x' } }), false);
});
