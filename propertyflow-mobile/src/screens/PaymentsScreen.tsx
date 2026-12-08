import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { errorMessage, listPayments } from '../api/client';
import { Card, Loading, Notice, ScreenFrame } from '../components/ui';
import type { Payment } from '../types';
import { colors } from '../theme';

function money(value: string) {
  const amount = Number(value);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PaymentsScreen() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const page = await listPayments({ page: 1, limit: 100 });
      setPayments(page.items);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScreenFrame
      title="Payment history"
      subtitle="Recent rent collections recorded in your account."
      refreshing={loading}
      onRefresh={() => void load()}
    >
      {error ? <Notice message={error} /> : null}
      {loading ? <Loading /> : null}
      {!loading && payments.length === 0 ? (
        <Notice message="No payments have been recorded yet." tone="info" />
      ) : null}
      {payments.map((payment) => (
        <PaymentCard key={payment.id} payment={payment} />
      ))}
    </ScreenFrame>
  );
}

function PaymentCard({ payment }: { payment: Payment }) {
  const tenant = payment.invoice?.agreement?.tenant;
  const name = tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Tenant';
  const date = new Date(payment.paymentDate);
  return (
    <Card>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.date}>
        {Number.isNaN(date.getTime()) ? payment.paymentDate : date.toLocaleDateString()}
      </Text>
      <Text style={styles.mode}>{payment.paymentMode.replace('_', ' ')}</Text>
      {payment.referenceNumber ? (
        <Text style={styles.reference}>Ref: {payment.referenceNumber}</Text>
      ) : null}
      <Text style={styles.amount}>{money(payment.amountPaid)}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  name: { color: colors.text, fontSize: 15, fontWeight: '700' },
  date: { color: colors.muted, fontSize: 12 },
  mode: { color: colors.muted, fontSize: 12 },
  reference: { color: colors.muted, fontSize: 12 },
  amount: { color: colors.success, fontSize: 17, fontWeight: '700' },
});
