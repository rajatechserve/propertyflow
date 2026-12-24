import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { errorMessage, patchTo, postTo } from '../api/client';
import { AppButton, Card, Field, Loading, Notice, Row, ScreenFrame } from '../components/ui';
import { useList } from '../hooks';
import { colors } from '../theme';
import type { MaintenanceRequest, VisitorEntry } from '../types';

const NEXT: Record<string, { status: string; label: string; needs?: 'assignee' | 'notes' }[]> = {
  OPEN: [{ status: 'ASSIGNED', label: 'Assign', needs: 'assignee' }],
  ASSIGNED: [{ status: 'IN_PROGRESS', label: 'Start' }],
  IN_PROGRESS: [{ status: 'RESOLVED', label: 'Resolve', needs: 'notes' }],
  RESOLVED: [{ status: 'CLOSED', label: 'Close' }],
};

const VISITOR_ACTIONS: Record<string, { action: string; label: string }[]> = {
  EXPECTED: [
    { action: 'approve', label: 'Approve' },
    { action: 'check-in', label: 'Check in' },
    { action: 'reject', label: 'Reject' },
  ],
  CHECKED_IN: [{ action: 'check-out', label: 'Check out' }],
};

export function MaintenanceScreen() {
  const { items, loading, error, setError, load } = useList<MaintenanceRequest>('/maintenance');
  const [note, setNote] = useState('');

  async function move(id: string, status: string, needs?: 'assignee' | 'notes') {
    if (needs && !note.trim()) {
      setError(needs === 'assignee' ? 'Enter the assignee name first.' : 'Enter resolution notes first.');
      return;
    }
    try {
      await patchTo(`/maintenance/${id}/status`, {
        status,
        ...(needs === 'assignee' ? { assignedTo: note.trim() } : {}),
        ...(needs === 'notes' ? { resolutionNotes: note.trim() } : {}),
      });
      setNote('');
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <ScreenFrame title="Maintenance" subtitle="Track repair requests." refreshing={loading} onRefresh={() => void load()}>
      {error ? <Notice message={error} /> : null}
      {loading ? <Loading /> : null}
      <Field label="Assignee name / resolution notes" value={note} onChangeText={setNote} />
      {!loading && items.length === 0 ? <Notice tone="info" message="No maintenance requests." /> : null}
      {items.map((m) => (
        <Card key={m.id}>
          <Text style={styles.title}>{m.title}</Text>
          <Text style={styles.meta}>
            {m.status.replace('_', ' ')} · {m.priority}
            {m.assignedTo ? ` · ${m.assignedTo}` : ''}
          </Text>
          <Row>
            {(NEXT[m.status] ?? []).map((n) => (
              <AppButton key={n.status} title={n.label} secondary onPress={() => void move(m.id, n.status, n.needs)} />
            ))}
          </Row>
        </Card>
      ))}
    </ScreenFrame>
  );
}

export function VisitorsScreen() {
  const { items, loading, error, setError, load } = useList<VisitorEntry>('/visitors');

  async function run(id: string, action: string) {
    try {
      await postTo(`/visitors/${id}/${action}`);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <ScreenFrame title="Visitors" subtitle="Approve and log visitors." refreshing={loading} onRefresh={() => void load()}>
      {error ? <Notice message={error} /> : null}
      {loading ? <Loading /> : null}
      {!loading && items.length === 0 ? <Notice tone="info" message="No visitors." /> : null}
      {items.map((v) => (
        <Card key={v.id}>
          <Text style={styles.title}>{v.visitorName}</Text>
          <Text style={styles.meta}>
            {v.status.replace('_', ' ')}
            {v.purpose ? ` · ${v.purpose}` : ''}
          </Text>
          <Row>
            {(VISITOR_ACTIONS[v.status] ?? []).map((a) => (
              <AppButton key={a.action} title={a.label} secondary onPress={() => void run(v.id, a.action)} />
            ))}
          </Row>
        </Card>
      ))}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 12 },
});
