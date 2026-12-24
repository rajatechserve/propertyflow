import { Alert, Button } from '@mui/material';
import { useState } from 'react';
import { patch, post } from '../api/client';
import CrudPage, { type FieldDef, type Row } from '../components/CrudPage';
import { errorMessage } from '../utils/errors';
import { formatMoney, humanizeEnum } from '../utils/format';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const fields: FieldDef[] = [
  {
    name: 'propertyId',
    label: 'Property',
    required: true,
    remote: { path: '/properties', toOption: (r) => ({ value: r.id, label: String(r.propertyName) }) },
  },
  { name: 'title', label: 'Title', required: true },
  {
    name: 'priority',
    label: 'Priority',
    type: 'select',
    options: PRIORITIES.map((p) => ({ value: p, label: humanizeEnum(p) })),
  },
  { name: 'description', label: 'Description', type: 'multiline' },
];

const NEXT: Record<string, { status: string; label: string }[]> = {
  OPEN: [{ status: 'ASSIGNED', label: 'Assign' }],
  ASSIGNED: [{ status: 'IN_PROGRESS', label: 'Start' }],
  IN_PROGRESS: [{ status: 'RESOLVED', label: 'Resolve' }],
  RESOLVED: [{ status: 'CLOSED', label: 'Close' }],
};

function total(row: Row): string {
  const expenses = (row.expenses as { amount: string }[] | undefined) ?? [];
  return formatMoney(expenses.reduce((sum, e) => sum + Number(e.amount), 0).toFixed(2));
}

export default function MaintenancePage() {
  const [error, setError] = useState<string | null>(null);

  const advance = async (row: Row, status: string, refresh: () => void) => {
    const body: Record<string, string> = { status };
    if (status === 'ASSIGNED') {
      const who = window.prompt('Assign to (person or vendor)');
      if (!who) return;
      body.assignedTo = who;
    }
    if (status === 'RESOLVED') {
      const notes = window.prompt('Resolution notes');
      if (!notes) return;
      body.resolutionNotes = notes;
    }
    setError(null);
    try {
      await patch(`/maintenance/${row.id}/status`, body);
      refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const addExpense = async (row: Row, refresh: () => void) => {
    const description = window.prompt('Expense description');
    const amount = description ? window.prompt('Amount (e.g. 650.00)') : null;
    if (!description || !amount) return;
    setError(null);
    try {
      await post(`/maintenance/${row.id}/expenses`, {
        description,
        amount,
        expenseDate: new Date().toISOString().slice(0, 10),
      });
      refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <CrudPage
        testId="maintenance-page"
        title="Maintenance"
        singular="request"
        path="/maintenance"
        fields={fields}
        canEdit={false}
        canDelete={false}
        columns={[
          { header: 'Title', render: (r) => String(r.title) },
          { header: 'Priority', render: (r) => humanizeEnum(String(r.priority)) },
          { header: 'Status', render: (r) => humanizeEnum(String(r.status)) },
          { header: 'Assigned to', render: (r) => String(r.assignedTo ?? '—') },
          { header: 'Expenses', render: total },
        ]}
        rowActions={(row, refresh) => (
          <>
            {(NEXT[String(row.status)] ?? []).map((n) => (
              <Button key={n.status} size="small" onClick={() => void advance(row, n.status, refresh)}>
                {n.label}
              </Button>
            ))}
            {row.status !== 'CLOSED' && (
              <Button size="small" onClick={() => void addExpense(row, refresh)}>
                Add expense
              </Button>
            )}
          </>
        )}
      />
    </>
  );
}
