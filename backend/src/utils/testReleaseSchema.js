const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verifyAppSchema } = require('./ensureAppSchema');

test('release preflight checks physical column names without requiring a schema write', async () => {
  const visited = [];
  const db = {
    models: {
      Member: {
        getTableName: () => 'App_Member',
        rawAttributes: {
          fullName: { field: 'full_name', type: { key: 'STRING' } },
          derived: { field: 'derived', type: { key: 'VIRTUAL' } },
        },
      },
    },
    getQueryInterface: () => ({
      describeTable: async table => {
        visited.push(table);
        return { full_name: {} };
      },
    }),
  };
  await verifyAppSchema(db);
  assert.deepEqual(visited, ['App_Member']);
  db.getQueryInterface = () => ({ describeTable: async () => ({}) });
  await assert.rejects(verifyAppSchema(db), /App_Member: full_name/);
});
