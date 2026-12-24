import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { errorMessage, getFrom } from '../api/client';
import { Card, Loading, Notice, Row, ScreenFrame } from '../components/ui';
import { money } from '../hooks';
import { colors } from '../theme';
import type { AccountingSummary } from '../types';

export function AccountingScreen() {
  const [summary, setSummary] = useState<AccountingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      setSummary(await getFrom<AccountingSummary>('/accounting/summary'));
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
    <ScreenFrame title="Accounting" subtitle="Income and expenses this month." refreshing={loading} onRefresh={() => void load()}>
      {error ? <Notice message={error} /> : null}
      {loading && !summary ? <Loading /> : null}
      {summary ? (
        <Row>
          <Card style={styles.flex}>
            <Text style={styles.label}>Income</Text>
            <Text style={[styles.value, { color: colors.success }]}>{money(summary.income)}</Text>
          </Card>
          <Card style={styles.flex}>
            <Text style={styles.label}>Expense</Text>
            <Text style={[styles.value, { color: colors.danger }]}>{money(summary.expense)}</Text>
          </Card>
          <Card style={styles.flex}>
            <Text style={styles.label}>Net</Text>
            <Text style={styles.value}>{money(summary.net)}</Text>
          </Card>
        </Row>
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { color: colors.muted, fontSize: 11 },
  value: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
