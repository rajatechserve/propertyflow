import { Alert, Box, Button, MenuItem, Paper, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { post } from '../api/client';
import CrudPage, { type FieldDef } from '../components/CrudPage';
import { errorMessage } from '../utils/errors';
import { formatDate, humanizeEnum } from '../utils/format';

const CHANNELS = ['WHATSAPP', 'SMS'];

const templateFields: FieldDef[] = [
  { name: 'name', label: 'Name', required: true, createOnly: true },
  {
    name: 'channel',
    label: 'Channel',
    type: 'select',
    required: true,
    createOnly: true,
    options: ['WHATSAPP', 'SMS', 'EMAIL', 'PUSH'].map((v) => ({ value: v, label: humanizeEnum(v) })),
  },
  { name: 'template', label: 'Template ({{tenantName}}, {{amount}}, {{month}})', type: 'multiline', required: true },
];

function Actions() {
  const [channel, setChannel] = useState('WHATSAPP');
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);

  const send = useMutation({
    mutationFn: () => post('/notifications/send', { channel, recipient, message }),
    onSuccess: () => setResult({ severity: 'success', text: 'Message sent.' }),
    onError: (e) => setResult({ severity: 'error', text: errorMessage(e) }),
  });
  const remind = useMutation({
    mutationFn: () => post<{ sent: number; failed: number }>('/notifications/rent-reminders', { channel }),
    onSuccess: (r) => setResult({ severity: r.failed ? 'error' : 'success', text: `Reminders sent: ${r.sent}, failed: ${r.failed}` }),
    onError: (e) => setResult({ severity: 'error', text: errorMessage(e) }),
  });

  return (
    <Paper sx={{ p: 2, mb: 2 }}>
      {result && <Alert severity={result.severity} sx={{ mb: 2 }} onClose={() => setResult(null)}>{result.text}</Alert>}
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField size="small" select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)} sx={{ minWidth: 140 }}>
          {CHANNELS.map((c) => <MenuItem key={c} value={c}>{humanizeEnum(c)}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Recipient mobile" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        <TextField size="small" label="Message" value={message} onChange={(e) => setMessage(e.target.value)} sx={{ flexGrow: 1, minWidth: 220 }} />
        <Button variant="contained" disabled={send.isPending || !recipient || !message} onClick={() => send.mutate()}>Send</Button>
        <Button variant="outlined" disabled={remind.isPending} onClick={() => remind.mutate()}>Send rent reminders (this month)</Button>
      </Box>
    </Paper>
  );
}

export default function NotificationsPage() {
  const [tab, setTab] = useState(0);
  return (
    <Box data-testid="notifications-page">
      <Typography variant="h5" gutterBottom>Notifications</Typography>
      <Actions />
      <Tabs value={tab} onChange={(_, v: number) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Templates" />
        <Tab label="Delivery log" />
      </Tabs>
      {tab === 0 ? (
        <CrudPage
          testId="notification-templates"
          title="Templates"
          singular="template"
          path="/notifications/templates"
          fields={templateFields}
          canDelete={false}
          columns={[
            { header: 'Name', render: (r) => String(r.name) },
            { header: 'Channel', render: (r) => humanizeEnum(r.channel) },
            { header: 'Template', render: (r) => String(r.template) },
            { header: 'Active', render: (r) => (r.isActive ? 'Yes' : 'No') },
          ]}
        />
      ) : (
        <CrudPage
          testId="notification-logs"
          title="Delivery log"
          singular="log"
          path="/notifications/logs"
          fields={[]}
          canCreate={false}
          canEdit={false}
          canDelete={false}
          columns={[
            { header: 'When', render: (r) => formatDate(r.createdAt) },
            { header: 'Channel', render: (r) => humanizeEnum(r.channel) },
            { header: 'Recipient', render: (r) => String(r.recipient) },
            { header: 'Status', render: (r) => humanizeEnum(r.status) },
          ]}
        />
      )}
    </Box>
  );
}
