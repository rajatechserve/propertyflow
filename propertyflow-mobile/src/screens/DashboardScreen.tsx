import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDashboard, errorMessage } from '../api/client';
import { Card, Loading, Notice, Row, ScreenFrame } from '../components/ui';
import type { DashboardSummary } from '../types';
import { colors } from '../theme';

function money(value: number | string | undefined) {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '₹0';
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function DashboardScreen() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setSummary(await getDashboard());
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
      title="Dashboard"
      subtitle="A clear view of your rental portfolio."
      refreshing={loading && summary !== null}
      onRefresh={() => void load()}
    >
      {error ? <Notice message={error} /> : null}
      {loading && !summary ? <Loading /> : null}
      {summary ? (
        <>
          <Row>
            <MetricCard title="Properties" value={summary.totalProperties} tint={colors.cardBlue} />
            <MetricCard title="Units" value={summary.totalUnits} tint="#F0ECFF" />
          </Row>
          <Row>
            <MetricCard title="Occupied" value={summary.occupiedUnits} tint={colors.cardGreen} />
            <MetricCard title="Vacant" value={summary.vacantUnits} tint={colors.cardAmber} />
          </Row>
          <Row>
            <MetricCard title="Tenants" value={summary.totalTenants} tint="#F0ECFF" />
            <MetricCard title="Expected rent" value={money(summary.expectedRent)} tint={colors.cardBlue} />
          </Row>
          <Card style={styles.incomeCard}>
            <Text style={styles.sectionTitle}>This month</Text>
            <View style={styles.incomeRow}>
              <Text style={styles.incomeLabel}>Collected</Text>
              <Text style={styles.collected}>{money(summary.collectedRent)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.incomeRow}>
              <Text style={styles.incomeLabel}>Pending</Text>
              <Text style={styles.pending}>{money(summary.pendingRent)}</Text>
            </View>
          </Card>
        </>
      ) : null}
    </ScreenFrame>
  );
}

function MetricCard({
  title,
  value,
  tint,
}: {
  title: string;
  value: string | number;
  tint: string;
}) {
  return (
    <Card style={[styles.metricCard, { backgroundColor: tint }]}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{title}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  metricCard: { flex: 1, minHeight: 86, justifyContent: 'center' },
  metricValue: { color: colors.text, fontSize: 23, fontWeight: '700' },
  metricLabel: { color: colors.muted, fontSize: 12 },
  incomeCard: { marginTop: 2 },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  incomeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  incomeLabel: { color: colors.muted, fontSize: 14 },
  collected: { color: colors.success, fontWeight: '700' },
  pending: { color: colors.warning, fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
