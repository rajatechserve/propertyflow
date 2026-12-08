import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { configuration, request } from './helpers.mjs';

const keys = [
  'PROPERTYFLOW_TEST_DISPOSABLE',
  'PROPERTYFLOW_TEST_API_URL',
  'PROPERTYFLOW_TEST_EMAIL',
  'PROPERTYFLOW_TEST_PASSWORD',
];

async function isolatedEnvironment(action) {
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  try {
    await action();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

async function fixtureServer(handler, action) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  process.env.PROPERTYFLOW_TEST_DISPOSABLE = 'true';
  process.env.PROPERTYFLOW_TEST_API_URL = `http://127.0.0.1:${address.port}`;
  process.env.PROPERTYFLOW_TEST_EMAIL = 'harness@example.com';
  process.env.PROPERTYFLOW_TEST_PASSWORD = 'non-production-test-fixture';
  try {
    await action();
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeIdleConnections();
    });
  }
}

test('runtime harness refuses unconfirmed or incomplete environments before making requests', () =>
  isolatedEnvironment(async () => {
    delete process.env.PROPERTYFLOW_TEST_DISPOSABLE;
    assert.throws(configuration, /dedicated disposable/);
    process.env.PROPERTYFLOW_TEST_DISPOSABLE = 'true';
    delete process.env.PROPERTYFLOW_TEST_API_URL;
    assert.throws(configuration, /Explicit test API URL/);
  }));

test('runtime harness sends authenticated JSON and unwraps the expected success response', () =>
  isolatedEnvironment(async () => {
    let received;
    await fixtureServer(
      (incoming, response) => {
        let raw = '';
        incoming.setEncoding('utf8');
        incoming.on('data', (chunk) => {
          raw += chunk;
        });
        incoming.on('end', () => {
          received = {
            method: incoming.method,
            authorization: incoming.headers.authorization,
            body: JSON.parse(raw),
          };
          response.writeHead(201, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify({ success: true, message: 'Success', data: { id: 'created' } }));
        });
      },
      async () => {
        const result = await request('/properties', {
          token: 'fixture-token',
          method: 'POST',
          body: { propertyName: 'Fixture' },
          expected: [200, 201],
        });
        assert.deepEqual(result.data, { id: 'created' });
        assert.deepEqual(received, {
          method: 'POST',
          authorization: 'Bearer fixture-token',
          body: { propertyName: 'Fixture' },
        });
      },
    );
  }));

test('runtime harness enforces both error envelopes and expected HTTP status', () =>
  isolatedEnvironment(async () => {
    await fixtureServer(
      (_incoming, response) => {
        response.writeHead(401, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ success: false, message: 'Unauthorized', errors: [] }));
      },
      async () => {
        const denied = await request('/auth/profile', { expected: 401 });
        assert.equal(denied.json.success, false);
        await assert.rejects(request('/auth/profile', { expected: 200 }), /expected 200, got 401/);
      },
    );
  }));
