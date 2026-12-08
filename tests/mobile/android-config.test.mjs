import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const appJson = require('../../propertyflow-mobile/app.json');
const configure = require('../../propertyflow-mobile/app.config.js');

test('Android app defaults to blocking cleartext traffic', () => {
  const previous = process.env.PROPERTYFLOW_ALLOW_HTTP;
  delete process.env.PROPERTYFLOW_ALLOW_HTTP;
  try {
    const config = configure({ config: appJson.expo });
    assert.equal(config.android.usesCleartextTraffic, false);
  } finally {
    if (previous === undefined) delete process.env.PROPERTYFLOW_ALLOW_HTTP;
    else process.env.PROPERTYFLOW_ALLOW_HTTP = previous;
  }
});

test('Android debug HTTP requires explicit local opt-in', () => {
  const previous = process.env.PROPERTYFLOW_ALLOW_HTTP;
  process.env.PROPERTYFLOW_ALLOW_HTTP = 'true';
  try {
    const config = configure({ config: appJson.expo });
    assert.equal(config.android.usesCleartextTraffic, true);
  } finally {
    if (previous === undefined) delete process.env.PROPERTYFLOW_ALLOW_HTTP;
    else process.env.PROPERTYFLOW_ALLOW_HTTP = previous;
  }
});
