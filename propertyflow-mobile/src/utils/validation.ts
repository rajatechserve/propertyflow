export function validateCredentials(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return 'Enter a valid email address.';
  }
  if (password.length < 8) return 'Password must contain at least 8 characters.';
  return null;
}

export function validateTenantInput(input: {
  firstName: string;
  lastName: string;
  mobileNumber: string;
  email: string;
}) {
  if (
    !input.firstName.trim() ||
    !input.lastName.trim() ||
    !/^[6-9]\d{9}$/.test(input.mobileNumber)
  ) {
    return 'Enter the tenant name and a valid 10-digit Indian mobile number.';
  }
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validatePaymentAmount(input: string, balance: string | number) {
  const amount = Number(input);
  if (!Number.isFinite(amount) || !Number.isFinite(Number(balance))) {
    return { error: 'Enter a valid payment amount.', amountCents: 0 };
  }
  const amountCents = Math.round(amount * 100);
  const balanceCents = Math.round(Number(balance) * 100);
  if (amountCents <= 0) {
    return { error: 'Enter a payment amount greater than zero.', amountCents };
  }
  if (amountCents > balanceCents) {
    return { error: 'Payment cannot exceed the remaining invoice balance.', amountCents };
  }
  return { error: null, amountCents };
}

export function validatePincode(pincode: string) {
  return /^\d{6}$/.test(pincode);
}
