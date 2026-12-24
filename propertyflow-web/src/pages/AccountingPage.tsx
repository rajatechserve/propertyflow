import { Alert, Box, Grid, Paper, Tab, Tabs, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { get } from '../api/client';
import CrudPage, { type FieldDef } from '../components/CrudPage';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, fullName, humanizeEnum } from '../utils/format';

interface AccountSummary {
  month: number;
  year: number;
  income: string;
  expense: string;
  net: string;
  byProperty: { propertyId: string | null; propertyName: string; income: string; expense: string }[];
}

const propertyOption = { path: '/properties', toOption: (r: { id: string; propertyName?: unknown }) => ({ value: r.id, label: String(r.propertyName) }) };

const entryFields: FieldDef[] = [
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    required: true,
    options: [
      { value: 'INCOME', label: 'Income' },
      { value: 'EXPENSE', label: 'Expense' },
    ],
  },
  { name: 'description', label: 'Description', required: true },
  { name: 'amount', label: 'Amount', type: 'number', step: '0.01', required: true },
  { name: 'entryDate', label: 'Date', type: 'date', required: true },
  { name: 'propertyId', label: 'Property', remote: propertyOption },
];

const depositFields: FieldDef[] = [
  {
    name: 'agreementId',
    label: 'Agreement',
    required: true,
    remote: {
      path: '/agreements',
      toOption: (r) => ({
        value: r.id,
        label: `${fullName(r.tenant as never)} / ${String((r.unit as { unitNumber?: string } | null)?.unitNumber ?? '')}`,
      }),
    },
  },
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    required: true,
    options: ['RECEIPT', 'DEDUCTION', 'REFUND', 'ADJUSTMENT'].map((v) => ({ value: v, label: humanizeEnum(v) })),
  },
  { name: 'amount', label: 'Amount', type: 'number', step: '0.01', required: true },
  { name: 'transactionDate', label: 'Date', type: 'date', required: true },
  { name: 'description', label: 'Description' },
];

function SummaryCards() {
  const { data, error } = useQuery({ queryKey: ['accounting-summary'], queryFn: () => get<AccountSummary>('/accounting/summary') });
  if (error) return <Alert severity="error">{errorMessage(error)}</Alert>;
  if (!data) return null;
  const cards = [
    { label: 'Income (this month)', value: data.income },
    { label: 'Expense (this month)', value: data.expense },
    { label: 'Net', value: data.net },
  ];
  return (
    <Grid container spacing={2} sx={{ mb: 2 }}>
      {cards.map((c) => (
        <Grid item xs={12} sm={4} key={c.label}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="body2" color="text.secondary">{c.label}</Typography>
            <Typography variant="h5">{formatMoney(c.value)}</Typography>
          </Paper>
        </Grid>
      ))}
    </Grid>
  );
}

export default function AccountingPage() {
  const [tab, setTab] = useState(0);
  return (
    <Box data-testid="accounting-page">
      <Typography variant="h5" gutterBottom>Accounting</Typography>
      <SummaryCards />
      <Tabs value={tab} onChange={(_, v: number) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Income & expenses" />
        <Tab label="Security deposits" />
      </Tabs>
      {tab === 0 ? (
        <CrudPage
          testId="accounting-entries"
          title="Ledger"
          singular="entry"
          path="/accounting/entries"
          fields={entryFields}
          canEdit={false}
          canDelete={false}
          columns={[
            { header: 'Date', render: (r) => formatDate(r.entryDate) },
            { header: 'Type', render: (r) => humanizeEnum(r.type) },
            { header: 'Description', render: (r) => String(r.description) },
            { header: 'Property', render: (r) => String((r.property as { propertyName?: string } | null)?.propertyName ?? '') },
            { header: 'Amount', render: (r) => formatMoney(r.amount) },
          ]}
        />
      ) : (
        <CrudPage
          testId="accounting-deposits"
          title="Security deposit ledger"
          singular="transaction"
          path="/accounting/security-deposits"
          fields={depositFields}
          canEdit={false}
          canDelete={false}
          columns={[
            { header: 'Date', render: (r) => formatDate(r.transactionDate) },
            { header: 'Tenant', render: (r) => fullName((r.agreement as { tenant?: never } | null)?.tenant) },
            { header: 'Type', render: (r) => humanizeEnum(r.type) },
            { header: 'Amount', render: (r) => formatMoney(r.amount) },
            { header: 'Note', render: (r) => String(r.description ?? '') },
          ]}
        />
      )}
    </Box>
  );
}
