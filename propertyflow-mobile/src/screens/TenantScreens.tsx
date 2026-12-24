import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { errorMessage, getFrom, postTo } from '../api/client';
import { AppButton, Card, Field, Loading, Notice, ScreenFrame } from '../components/ui';
import { money, useList } from '../hooks';
import { colors } from '../theme';
import type { CheckoutOrder, Invoice, MaintenanceRequest, Payment, PortalMe, VisitorEntry } from '../types';
import { openCheckout } from '../utils/razorpay';

export function TenantHomeScreen() {
  const [me, setMe] = useState<PortalMe | null>(null);
  const [meError, setMeError] = useState('');
  const invoices = useList<Invoice>('/portal/invoices');
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const [busyId, setBusyId] = useState('');

  const loadMe = useCallback(async () => {
    try {
      setMe(await getFrom<PortalMe>('/portal/me'));
    } catch (reason) {
      setMeError(errorMessage(reason));
    }
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  async function pay(invoice: Invoice) {
    setMessage(null);
    setBusyId(invoice.id);
    try {
      const order = await postTo<CheckoutOrder>('/portal/pay/order', { invoiceId: invoice.id });
      const result = await openCheckout(order, `Rent ${invoice.month}/${invoice.year}`);
      if (result) {
        await postTo('/portal/pay/verify', result);
        setMessage({ text: 'Payment received. Thank you!', tone: 'success' });
      }
      await invoices.load();
    } catch (reason) {
      setMessage({ text: errorMessage(reason), tone: 'error' });
    } finally {
      setBusyId('');
    }
  }

  return (
    <ScreenFrame
      title={me ? `Hello, ${me.tenant.firstName}` : 'My home'}
      subtitle={me?.agreement ? `${me.agreement.property.propertyName} · Unit ${me.agreement.unit.unitNumber}` : 'Your rental details'}
      refreshing={invoices.loading}
      onRefresh={() => {
        void loadMe();
        void invoices.load();
      }}
    >
      {meError ? <Notice message={meError} /> : null}
      {invoices.error ? <Notice message={invoices.error} /> : null}
      {message ? <Notice message={message.text} tone={message.tone} /> : null}
      {me?.agreement ? (
        <Card>
          <Text style={styles.label}>Monthly rent</Text>
          <Text style={styles.value}>{money(me.agreement.monthlyRent)}</Text>
          <Text style={styles.label}>Security deposit</Text>
          <Text style={styles.value}>{money(me.agreement.securityDeposit)}</Text>
        </Card>
      ) : null}
      <Text style={styles.section}>Rent invoices</Text>
      {invoices.loading ? <Loading /> : null}
      {invoices.items.map((invoice) => (
        <Card key={invoice.id}>
          <Text style={styles.value}>
            {invoice.month}/{invoice.year} · {invoice.status}
          </Text>
          <Text style={styles.label}>
            Rent {money(invoice.rentAmount)} · Balance {money(invoice.balance)}
          </Text>
          {Number(invoice.balance) > 0 ? (
            <AppButton title="Pay online" disabled={busyId === invoice.id} onPress={() => void pay(invoice)} />
          ) : null}
        </Card>
      ))}
    </ScreenFrame>
  );
}

export function TenantPaymentsScreen() {
  const { items, loading, error, load } = useList<Payment>('/portal/payments');
  return (
    <ScreenFrame title="Payment history" subtitle="Your recorded rent payments." refreshing={loading} onRefresh={() => void load()}>
      {error ? <Notice message={error} /> : null}
      {loading ? <Loading /> : null}
      {!loading && items.length === 0 ? <Notice tone="info" message="No payments yet." /> : null}
      {items.map((p) => (
        <Card key={p.id}>
          <Text style={styles.value}>{money(p.amountPaid)}</Text>
          <Text style={styles.label}>
            {new Date(p.paymentDate).toLocaleDateString()} · {p.paymentMode.replace('_', ' ')}
          </Text>
        </Card>
      ))}
    </ScreenFrame>
  );
}

export function TenantRequestsScreen() {
  const maintenance = useList<MaintenanceRequest>('/portal/maintenance');
  const visitors = useList<VisitorEntry>('/portal/visitors');
  const [title, setTitle] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [error, setError] = useState('');

  async function submit(kind: 'maintenance' | 'visitors') {
    setError('');
    try {
      if (kind === 'maintenance') {
        await postTo('/portal/maintenance', { title: title.trim() });
        setTitle('');
        await maintenance.load();
      } else {
        await postTo('/portal/visitors', { visitorName: visitorName.trim() });
        setVisitorName('');
        await visitors.load();
      }
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <ScreenFrame
      title="Requests"
      subtitle="Report an issue or pre-register a visitor."
      refreshing={maintenance.loading || visitors.loading}
      onRefresh={() => {
        void maintenance.load();
        void visitors.load();
      }}
    >
      {error || maintenance.error || visitors.error ? <Notice message={error || maintenance.error || visitors.error} /> : null}
      <Field label="New maintenance issue" value={title} onChangeText={setTitle} />
      <AppButton title="Report issue" disabled={!title.trim()} onPress={() => void submit('maintenance')} />
      {maintenance.items.map((m) => (
        <Card key={m.id}>
          <Text style={styles.value}>{m.title}</Text>
          <Text style={styles.label}>{m.status.replace('_', ' ')}</Text>
        </Card>
      ))}
      <Text style={styles.section}>Visitors</Text>
      <Field label="Visitor name" value={visitorName} onChangeText={setVisitorName} />
      <AppButton title="Add visitor" disabled={!visitorName.trim()} onPress={() => void submit('visitors')} />
      {visitors.items.map((v) => (
        <Card key={v.id}>
          <Text style={styles.value}>{v.visitorName}</Text>
          <Text style={styles.label}>{v.status.replace('_', ' ')}</Text>
        </Card>
      ))}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 12 },
  value: { color: colors.text, fontSize: 15, fontWeight: '700' },
  section: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 8 },
});
