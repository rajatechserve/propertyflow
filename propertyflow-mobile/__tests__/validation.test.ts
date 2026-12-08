import {
  validateCredentials,
  validatePaymentAmount,
  validatePincode,
  validateTenantInput,
} from '../src/utils/validation';

describe('mobile form validation', () => {
  it('accepts a normalized email and rejects malformed credentials', () => {
    expect(validateCredentials(' OWNER@EXAMPLE.COM ', 'strong-password')).toBeNull();
    expect(validateCredentials('not-an-email', 'strong-password')).toMatch(/valid email/i);
    expect(validateCredentials('owner@example.com', 'short')).toMatch(/8 characters/i);
  });

  it('validates tenant contact details before submission', () => {
    const tenant = {
      firstName: 'Asha',
      lastName: 'Kumar',
      mobileNumber: '9876543210',
      email: 'asha@example.com',
    };
    expect(validateTenantInput(tenant)).toBeNull();
    expect(validateTenantInput({ ...tenant, mobileNumber: '12345' })).toMatch(/10-digit/i);
    expect(validateTenantInput({ ...tenant, email: 'bad' })).toMatch(/valid email/i);
  });

  it('rejects invalid pincode and prevents partial-payment overcollection to paise precision', () => {
    expect(validatePincode('600001')).toBe(true);
    expect(validatePincode('60001')).toBe(false);
    expect(validatePaymentAmount('0', '100.00').error).toMatch(/greater than zero/i);
    expect(validatePaymentAmount('100.01', '100.00').error).toMatch(/exceed/i);
    expect(validatePaymentAmount('33.35', '100.05')).toEqual({
      error: null,
      amountCents: 3335,
    });
  });
});
