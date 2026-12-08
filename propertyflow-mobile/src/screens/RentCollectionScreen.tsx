import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import {
  errorMessage,
  listInvoices,
  recordPayment,
} from '../api/client';
import { AppButton, Card, Field, Loading, Notice, Row, ScreenFrame } from '../components/ui';
import type { Invoice } from '../types';
import { colors } from '../theme';
import { validatePaymentAmount } from '../utils/validation';

type PaymentMode = 'CASH' | 'UPI' | 'CHEQUE' | 'BANK_TRANSFER';
const paymentModes: PaymentMode[] = ['UPI', 'CASH', 'CHEQUE', 'BANK_TRANSFER'];

function money(value: number | string) {
  const amount = Number(value);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function tenantName(invoice: Invoice) {
  const tenant = invoice.agreement?.tenant;
  return tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Tenant';
}

export function RentCollectionScreen() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [amount, setAmount] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const page = await listInvoices({ page: 1, limit: 100 });
      setInvoices(page.items.filter((invoice) => Number(invoice.balance) > 0));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitPayment() {
    if (!selected) return;
    setError('');
    setNotice('');
    const validation = validatePaymentAmount(amount, selected.balance);
    if (validation.error) {
      setError(
        validation.error === 'Payment cannot exceed the remaining invoice balance.'
          ? `Payment cannot exceed the remaining balance of ${money(selected.balance)}.`
          : validation.error,
      );
      return;
    }
    setSaving(true);
    try {
      await recordPayment({
        invoiceId: selected.id,
        amountPaid: validation.amountCents / 100,
        paymentDate: new Date().toISOString(),
        paymentMode: mode,
        referenceNumber: referenceNumber.trim() || undefined,
      });
      setSelected(null);
      setAmount('');
      setReferenceNumber('');
      setNotice('Payment recorded successfully.');
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenFrame
      title="Rent collection"
      subtitle="Record full or partial payments against outstanding invoices."
      refreshing={loading}
      onRefresh={() => void load()}
    >
      {error ? <Notice message={error} /> : null}
      {notice ? <Notice message={notice} tone="success" /> : null}
      {selected ? (
        <Card style={styles.paymentForm}>
          <Text style={styles.formTitle}>Collect rent</Text>
          <Text style={styles.description}>
            {tenantName(selected)} · Remaining {money(selected.balance)}
          </Text>
          <Field
            label="Amount paid"
            value={amount}
            onChangeText={(value) => setAmount(value.replace(/[^\d.]/g, ''))}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
          <Text style={styles.label}>Payment method</Text>
          <Row>
            {paymentModes.map((item) => (
              <TouchableOpacity
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === item }}
                onPress={() => setMode(item)}
                style={[styles.mode, mode === item && styles.selectedMode]}
              >
                <Text style={[styles.modeText, mode === item && styles.selectedModeText]}>
                  {item.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </Row>
          <Field
            label="Reference number (optional)"
            value={referenceNumber}
            onChangeText={setReferenceNumber}
            placeholder="Transaction or cheque reference"
          />
          <AppButton title="Record payment" onPress={() => void submitPayment()} disabled={saving} />
          <AppButton
            title="Cancel"
            secondary
            onPress={() => {
              setSelected(null);
              setError('');
            }}
          />
        </Card>
      ) : null}
      {loading ? <Loading /> : null}
      {!loading && invoices.length === 0 ? (
        <Notice message="No outstanding invoices to collect." tone="info" />
      ) : null}
      {!loading
        ? invoices.map((invoice) => (
            <Card key={invoice.id}>
              <Text style={styles.formTitle}>{tenantName(invoice)}</Text>
              <Text style={styles.description}>
                {invoice.agreement?.property?.propertyName ?? 'Property'}
                {invoice.agreement?.unit?.unitNumber
                  ? ` · Unit ${invoice.agreement.unit.unitNumber}`
                  : ''}
              </Text>
              <Text style={styles.description}>
                {String(invoice.month).padStart(2, '0')}/{invoice.year} · {invoice.status}
              </Text>
              <Text style={styles.amount}>Balance {money(invoice.balance)}</Text>
              <AppButton
                title="Record payment"
                onPress={() => {
                  setSelected(invoice);
                  setAmount(invoice.balance);
                  setError('');
                }}
              />
            </Card>
          ))
        : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  paymentForm: { gap: 12, marginBottom: 4 },
  formTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  description: { color: colors.muted, fontSize: 13 },
  amount: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  label: { color: colors.text, fontSize: 13, fontWeight: '600' },
  mode: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectedMode: { borderColor: colors.primary, backgroundColor: colors.cardBlue },
  modeText: { color: colors.muted, fontSize: 10, fontWeight: '600' },
  selectedModeText: { color: colors.primary },
});
