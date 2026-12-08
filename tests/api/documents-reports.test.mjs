import assert from 'node:assert/strict';
import test from 'node:test';
import {
  binary,
  configuration,
  createTenant,
  currentPeriod,
  login,
  logout,
  request,
} from './helpers.mjs';

test('authenticated document upload/read/delete and report exports', async () => {
  configuration();
  await request('/documents', { expected: 401 });
  const token = await login();
  let tenant;
  let document;
  try {
    tenant = await createTenant(token);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8WQAAAAASUVORK5CYII=',
      'base64',
    );
    const upload = new FormData();
    upload.append('file', new Blob([png], { type: 'image/png' }), 'test.png');
    upload.append('type', 'AADHAAR');
    upload.append('tenantId', tenant.id);
    ({ data: document } = await request('/documents', {
      token,
      method: 'POST',
      body: upload,
      expected: 201,
    }));
    const { data: metadata } = await request(`/documents/${document.id}`, { token });
    assert.equal(metadata.id, document.id);
    const denied = await binary(`/documents/${document.id}/download`);
    assert.equal(denied.response.status, 401);
    const downloaded = await binary(`/documents/${document.id}/download`, token);
    assert.equal(downloaded.response.status, 200);
    assert.deepEqual(downloaded.bytes, png);

    const spoof = new FormData();
    spoof.append('file', new Blob(['not an image'], { type: 'image/png' }), 'spoof.png');
    spoof.append('type', 'AADHAAR');
    spoof.append('tenantId', tenant.id);
    await request('/documents', { token, method: 'POST', body: spoof, expected: 400 });

    const { month, year } = currentPeriod();
    for (const type of ['collection', 'outstanding', 'property-performance']) {
      const { data } = await request(`/reports/${type}?month=${month}&year=${year}`, { token });
      assert.ok(Array.isArray(data));
      const pdf = await binary(`/reports/${type}/export?format=pdf&month=${month}&year=${year}`, token);
      assert.equal(pdf.response.status, 200);
      assert.equal(pdf.bytes.subarray(0, 5).toString(), '%PDF-');
      const excel = await binary(
        `/reports/${type}/export?format=excel&month=${month}&year=${year}`,
        token,
      );
      assert.equal(excel.response.status, 200);
      assert.equal(excel.bytes.subarray(0, 2).toString(), 'PK');
    }
    await request(`/documents/${document.id}`, { token, method: 'DELETE' });
    await request(`/documents/${document.id}`, { token, expected: 404 });
    document = undefined;
  } finally {
    if (document) await request(`/documents/${document.id}`, { token, method: 'DELETE' });
    if (tenant) await request(`/tenants/${tenant.id}`, { token, method: 'DELETE' });
    await logout(token);
  }
});
