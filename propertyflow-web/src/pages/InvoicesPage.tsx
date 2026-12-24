import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, post } from '../api/client';
import { INVOICE_STATUSES, PAYMENT_MODES, type Invoice, type Paginated } from '../types';
import { errorMessage } from '../utils/errors';
import { openCheckout, type CheckoutOrder } from '../utils/razorpay';
import { formatDate, formatMoney, fullName, humanizeEnum, monthName } from '../utils/format';

const now = new Date();

export default function InvoicesPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [genMonth, setGenMonth] = useState(String(now.getMonth() + 1));
  const [genYear, setGenYear] = useState(String(now.getFullYear()));
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('UPI');
  const [reference, setReference] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['invoices', page, limit, status],
    queryFn: () => get<Paginated<Invoice>>('/invoices', { page: page + 1, limit, status }),
  });

  const generate = useMutation({
    mutationFn: () => post('/invoices/generate', { month: Number(genMonth), year: Number(genYear) }),
    onSuccess: () => {
      setMessage({ severity: 'success', text: 'Invoices generated.' });
      void qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (e) => setMessage({ severity: 'error', text: errorMessage(e) }),
  });

  const pay = useMutation({
    mutationFn: async () => {
      if (mode === 'ONLINE') {
        const order = await post<CheckoutOrder>('/gateway/razorpay/orders', { invoiceId: paying?.id, amount });
        const result = await openCheckout(order, 'PropertyFlow', 'Rent payment');
        if (result) await post('/gateway/razorpay/verify', result);
        return;
      }
      await post('/payments', {
        invoiceId: paying?.id,
        amountPaid: amount,
        paymentDate: new Date().toISOString().slice(0, 10),
        paymentMode: mode,
        referenceNumber: reference || undefined,
      });
    },
    onSuccess: () => {
      setPaying(null);
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (e) => setPayError(errorMessage(e)),
  });

  const startPay = (inv: Invoice) => {
    setPaying(inv);
    setAmount(inv.balance);
    setReference('');
    setMode('UPI');
    setPayError(null);
  };

  return (
    <Box data-testid="invoices-page">
      <Typography variant="h5" gutterBottom>
        Invoices
      </Typography>
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField size="small" select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} sx={{ minWidth: 140 }}>
          <MenuItem value="">All</MenuItem>
          {INVOICE_STATUSES.map((s) => (
            <MenuItem key={s} value={s}>{humanizeEnum(s)}</MenuItem>
          ))}
        </TextField>
        <Box sx={{ flexGrow: 1 }} />
        <TextField size="small" type="number" label="Month" value={genMonth} onChange={(e) => setGenMonth(e.target.value)} sx={{ width: 90 }} />
        <TextField size="small" type="number" label="Year" value={genYear} onChange={(e) => setGenYear(e.target.value)} sx={{ width: 110 }} />
        <Button variant="contained" onClick={() => generate.mutate()} disabled={generate.isPending}>
          Generate invoices
        </Button>
      </Box>
      {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
      {list.error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(list.error)}</Alert>}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Tenant</TableCell>
              <TableCell>Property / Unit</TableCell>
              <TableCell>Period</TableCell>
              <TableCell>Due</TableCell>
              <TableCell align="right">Rent</TableCell>
              <TableCell align="right">Paid</TableCell>
              <TableCell align="right">Balance</TableCell>
              <TableCell>Status</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {(list.data?.items ?? []).map((inv) => (
              <TableRow key={inv.id} hover>
                <TableCell>{fullName(inv.agreement?.tenant as never)}</TableCell>
                <TableCell>
                  {inv.agreement?.property?.propertyName} / {inv.agreement?.unit?.unitNumber}
                </TableCell>
                <TableCell>{monthName(inv.month)} {inv.year}</TableCell>
                <TableCell>{formatDate(inv.dueDate)}</TableCell>
                <TableCell align="right">{formatMoney(inv.rentAmount)}</TableCell>
                <TableCell align="right">{formatMoney(inv.paidAmount)}</TableCell>
                <TableCell align="right">{formatMoney(inv.balance)}</TableCell>
                <TableCell>{humanizeEnum(inv.status)}</TableCell>
                <TableCell align="right">
                  {inv.status !== 'PAID' && (
                    <Button size="small" onClick={() => startPay(inv)}>Record payment</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!list.isLoading && (list.data?.items.length ?? 0) === 0 && (
              <TableRow><TableCell colSpan={9} align="center">No invoices found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={list.data?.total ?? 0}
          page={page}
          rowsPerPage={limit}
          rowsPerPageOptions={[10, 20, 50]}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setLimit(Number(e.target.value)); setPage(0); }}
        />
      </TableContainer>

      <Dialog open={paying !== null} onClose={() => setPaying(null)} fullWidth maxWidth="xs">
        <DialogTitle>Record payment</DialogTitle>
        <DialogContent>
          {payError && <Alert severity="error" sx={{ mb: 2 }}>{payError}</Alert>}
          <TextField fullWidth margin="normal" type="number" label="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputProps={{ step: '0.01' }} />
          <TextField fullWidth margin="normal" select label="Mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            {PAYMENT_MODES.map((m) => (
              <MenuItem key={m} value={m}>{humanizeEnum(m)}</MenuItem>
            ))}
          </TextField>
          <TextField fullWidth margin="normal" label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaying(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => pay.mutate()} disabled={pay.isPending || !amount}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
