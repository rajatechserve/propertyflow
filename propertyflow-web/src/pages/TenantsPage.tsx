import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { post } from '../api/client';
import CrudPage, { type FieldDef, type Row } from '../components/CrudPage';
import { errorMessage } from '../utils/errors';
import { fullName } from '../utils/format';

const fields: FieldDef[] = [
  { name: 'firstName', label: 'First name', required: true },
  { name: 'lastName', label: 'Last name', required: true },
  { name: 'mobileNumber', label: 'Mobile', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'aadhaarNumber', label: 'Aadhaar' },
  { name: 'panNumber', label: 'PAN' },
  { name: 'emergencyContact', label: 'Emergency contact' },
  { name: 'address', label: 'Address', type: 'multiline' },
];

interface Invite {
  inviteLink: string;
  expiresAt: string;
}

export default function TenantsPage() {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendInvite = async (row: Row) => {
    setError(null);
    try {
      setInvite(await post<Invite>('/invitations', { tenantId: row.id }));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <CrudPage
        testId="tenants-page"
        title="Tenants"
        singular="tenant"
        path="/tenants"
        fields={fields}
        columns={[
          { header: 'Name', render: (r) => fullName(r as never) },
          { header: 'Mobile', render: (r) => String(r.mobileNumber) },
          { header: 'Email', render: (r) => String(r.email ?? '') },
          { header: 'App access', render: (r) => (r.userId ? 'Active' : 'Not invited') },
        ]}
        rowActions={(row) =>
          row.userId ? null : (
            <Button size="small" onClick={() => void sendInvite(row)}>
              Invite to app
            </Button>
          )
        }
      />
      <Dialog open={invite !== null} onClose={() => setInvite(null)} fullWidth maxWidth="sm">
        <DialogTitle>Tenant invitation</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Share this link with the tenant. It is shown only once and expires on {invite ? new Date(invite.expiresAt).toLocaleDateString() : ''}.
          </Typography>
          <TextField fullWidth value={invite?.inviteLink ?? ''} InputProps={{ readOnly: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInvite(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
