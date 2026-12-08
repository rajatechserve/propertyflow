import assert from 'node:assert/strict';
import test from 'node:test';
import {
  configuration,
  createProperty,
  createTenant,
  currentPeriod,
  login,
  logout,
  request,
} from './helpers.mjs';

test('agreement, idempotent invoice generation, concurrent partial payments and ledger persistence', async () => {
  configuration();
  await request('/properties', { expected: 401 });
  const token = await login();
  let agreement;
  try {
    const property = await createProperty(token);
    const tenant = await createTenant(token);
    const { data: unit } = await request('/units', {
      token,
      method: 'POST',
      expected: 201,
      body: {
        propertyId: property.id,
        unitNumber: 'A-1',
        rentAmount: 1000.05,
        maintenanceAmount: 0,
      },
    });
    const period = currentPeriod();
    const agreementBody = {
      tenantId: tenant.id,
      propertyId: property.id,
      unitId: unit.id,
      startDate: period.startDate,
      endDate: period.endDate,
      monthlyRent: 1000.05,
      securityDeposit: 2000,
      dueDay: 5,
    };
    ({ data: agreement } = await request('/agreements', {
      token,
      method: 'POST',
      expected: 201,
      body: agreementBody,
    }));
    await request('/agreements', {
      token,
      method: 'POST',
      expected: [400, 409],
      body: agreementBody,
    });
    const { data: occupied } = await request(`/units/${unit.id}`, { token });
    assert.equal(occupied.status, 'OCCUPIED');
    for (let i = 0; i < 2; i += 1) {
      await request('/invoices/generate', {
        token,
        method: 'POST',
        expected: [200, 201],
        body: { month: period.month, year: period.year },
      });
    }
    const { data: list } = await request(
      `/invoices?month=${period.month}&year=${period.year}&limit=100&page=1`,
      { token },
    );
    const invoices = list.items.filter((item) => item.agreementId === agreement.id);
    assert.equal(invoices.length, 1);
    const invoice = invoices[0];
    assert.equal(Number(invoice.rentAmount), 1000.05);
    const record = (amountPaid, expected = 201) =>
      request('/payments', {
        token,
        method: 'POST',
        expected,
        body: {
          invoiceId: invoice.id,
          amountPaid,
          paymentDate: new Date().toISOString(),
          paymentMode: 'UPI',
          referenceNumber: `acceptance-${amountPaid}`,
        },
      });
    await record(333.35);
    const { data: partial } = await request(`/invoices/${invoice.id}`, { token });
    assert.equal(partial.status, 'PARTIAL');
    assert.equal(Number(partial.balance), 666.7);

    const simultaneous = await Promise.all([
      record(500, [201, 400, 409]),
      record(500, [201, 400, 409]),
    ]);
    assert.equal(simultaneous.filter((result) => result.response.status === 201).length, 1);
    const { data: afterRace } = await request(`/invoices/${invoice.id}`, { token });
    assert.equal(Number(afterRace.paidAmount), 833.35);
    assert.equal(Number(afterRace.balance), 166.7);
    await record(166.7);
    const { data: paid } = await request(`/invoices/${invoice.id}`, { token });
    assert.equal(paid.status, 'PAID');
    assert.equal(Number(paid.balance), 0);
    await record(0.01, [400, 409]);
    const { data: payments } = await request(`/payments?invoiceId=${invoice.id}&limit=100`, {
      token,
    });
    assert.equal(payments.items.length, 3);
    assert.equal(
      Math.round(payments.items.reduce((sum, payment) => sum + Number(payment.amountPaid), 0) * 100),
      100005,
    );
    await request(`/agreements/${agreement.id}`, {
      token,
      method: 'PATCH',
      body: { status: 'TERMINATED' },
    });
    const { data: vacant } = await request(`/units/${unit.id}`, { token });
    assert.equal(vacant.status, 'VACANT');
  } finally {
    if (agreement) {
      await request(`/agreements/${agreement.id}`, {
        token,
        method: 'PATCH',
        body: { status: 'TERMINATED' },
      });
    }
    await logout(token);
  }
});
