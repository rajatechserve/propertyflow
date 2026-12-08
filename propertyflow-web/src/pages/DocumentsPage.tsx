import { Alert, Box, Button, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { del, download, get, http, saveBlob } from '../api/client';
import { DOCUMENT_TYPES, type DocumentRecord, type Paginated, type Tenant } from '../types';
import { errorMessage } from '../utils/errors';
import { filenameFromDisposition, formatBytes, formatDate, fullName, humanizeEnum } from '../utils/format';

export default function DocumentsPage() {
  const qc = useQueryClient();
  const [type, setType] = useState('AADHAAR');
  const [tenantId, setTenantId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const docs = useQuery({
    queryKey: ['documents'],
    queryFn: () => get<Paginated<DocumentRecord>>('/documents', { limit: 100 }),
  });
  const tenants = useQuery({
    queryKey: ['options', '/tenants'],
    queryFn: () => get<Paginated<Tenant>>('/tenants', { limit: 100 }),
  });

  const upload = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      if (file) form.append('file', file);
      form.append('type', type);
      if (tenantId) form.append('tenantId', tenantId);
      await http.post('/documents', form);
    },
    onSuccess: () => {
      setFile(null);
      setError(null);
      void qc.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const downloadDoc = async (d: DocumentRecord) => {
    try {
      const { blob, disposition } = await download(`/documents/${d.id}/download`, {});
      saveBlob(blob, filenameFromDisposition(disposition, d.originalName ?? d.fileName ?? 'document'));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (d: DocumentRecord) => {
    if (!window.confirm('Delete this document?')) return;
    try {
      await del(`/documents/${d.id}`);
      void qc.invalidateQueries({ queryKey: ['documents'] });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Box data-testid="documents-page">
      <Typography variant="h5" gutterBottom>
        Documents
      </Typography>
      <Paper sx={{ p: 2, mb: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField select size="small" label="Type" value={type} onChange={(e) => setType(e.target.value)} sx={{ minWidth: 180 }}>
          {DOCUMENT_TYPES.map((t) => (
            <MenuItem key={t} value={t}>{humanizeEnum(t)}</MenuItem>
          ))}
        </TextField>
        <TextField select size="small" label="Tenant" value={tenantId} onChange={(e) => setTenantId(e.target.value)} sx={{ minWidth: 200 }}>
          <MenuItem value="">None</MenuItem>
          {(tenants.data?.items ?? []).map((t) => (
            <MenuItem key={t.id} value={t.id}>{fullName(t)}</MenuItem>
          ))}
        </TextField>
        <Button component="label" variant="outlined">
          {file ? file.name : 'Choose file'}
          <input type="file" hidden accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Button>
        <Button variant="contained" disabled={!file || upload.isPending} onClick={() => upload.mutate()}>
          Upload
        </Button>
      </Paper>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>File</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Size</TableCell>
              <TableCell>Uploaded</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(docs.data?.items ?? []).map((d) => (
              <TableRow key={d.id} hover>
                <TableCell>{d.originalName ?? d.fileName ?? d.name}</TableCell>
                <TableCell>{humanizeEnum(d.type)}</TableCell>
                <TableCell>{formatBytes(d.size)}</TableCell>
                <TableCell>{formatDate(d.createdAt)}</TableCell>
                <TableCell align="right">
                  <Button size="small" onClick={() => void downloadDoc(d)}>Download</Button>
                  <Button size="small" color="error" onClick={() => void remove(d)}>Delete</Button>
                </TableCell>
              </TableRow>
            ))}
            {!docs.isLoading && (docs.data?.items.length ?? 0) === 0 && (
              <TableRow><TableCell colSpan={5} align="center">No documents uploaded.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
