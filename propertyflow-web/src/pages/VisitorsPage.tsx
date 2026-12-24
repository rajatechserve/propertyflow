import { Alert, Button } from '@mui/material';
import { useState } from 'react';
import { post } from '../api/client';
import CrudPage, { type FieldDef, type Row } from '../components/CrudPage';
import { errorMessage } from '../utils/errors';
import { formatDate, humanizeEnum } from '../utils/format';

const fields: FieldDef[] = [
  {
    name: 'propertyId',
    label: 'Property',
    required: true,
    remote: { path: '/properties', toOption: (r) => ({ value: r.id, label: String(r.propertyName) }) },
  },
  {
    name: 'unitId',
    label: 'Unit',
    remote: {
      path: '/units',
      toOption: (r) => ({
        value: r.id,
        label: `${String((r.property as { propertyName?: string } | null)?.propertyName ?? '')} / ${String(r.unitNumber)}`,
      }),
    },
  },
  { name: 'visitorName', label: 'Visitor name', required: true },
  { name: 'mobileNumber', label: 'Mobile number' },
  { name: 'purpose', label: 'Purpose of visit', type: 'multiline' },
];

const ACTIONS: Record<string, { action: string; label: string }[]> = {
  EXPECTED: [
    { action: 'approve', label: 'Approve' },
    { action: 'check-in', label: 'Check in' },
    { action: 'reject', label: 'Reject' },
  ],
  CHECKED_IN: [{ action: 'check-out', label: 'Check out' }],
};

export default function VisitorsPage() {
  const [error, setError] = useState<string | null>(null);

  const run = async (row: Row, action: string, refresh: () => void) => {
    setError(null);
    try {
      await post(`/visitors/${row.id}/${action}`);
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
        testId="visitors-page"
        title="Visitors"
        singular="visitor"
        path="/visitors"
        fields={fields}
        canEdit={false}
        canDelete={false}
        columns={[
          { header: 'Visitor', render: (r) => String(r.visitorName) },
          { header: 'Mobile', render: (r) => String(r.mobileNumber ?? '—') },
          { header: 'Purpose', render: (r) => String(r.purpose ?? '—') },
          { header: 'Status', render: (r) => humanizeEnum(String(r.status)) },
          { header: 'Check-in', render: (r) => formatDate(r.checkInAt) },
          { header: 'Check-out', render: (r) => formatDate(r.checkOutAt) },
        ]}
        rowActions={(row, refresh) =>
          (ACTIONS[String(row.status)] ?? []).map((a) => (
            <Button key={a.action} size="small" onClick={() => void run(row, a.action, refresh)}>
              {a.label}
            </Button>
          ))
        }
      />
    </>
  );
}
