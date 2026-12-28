import PaymentIcon from '@mui/icons-material/Payment';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import PageHeader from '../components/PageHeader';
import type { Invoice, Paginated } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, humanizeEnum, monthName } from '../utils/format';
import { openCheckout, type CheckoutOrder } from '../utils/razorpay';

export default function TenantInvoicesPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [amount, setAmount] = useState('');
  const list = useQuery({
    queryKey: ['portal-invoices', page, limit],
    queryFn: () => get<Paginated<Invoice>>('/portal/invoices', { page: page + 1, limit }),
  });
  const pay = useMutation({
    mutationFn: async () => {
      const order = await post<CheckoutOrder>('/portal/pay/order', {
        invoiceId: invoice?.id,
        amount,
      });
      const result = await openCheckout(order, 'PropertyFlow', 'Rent payment');
      if (result) await post('/portal/pay/verify', result);
    },
    onSuccess: () => {
      setInvoice(null);
      void qc.invalidateQueries({ queryKey: ['portal-invoices'] });
      void qc.invalidateQueries({ queryKey: ['portal-invoices-preview'] });
    },
  });
  const start = (item: Invoice) => {
    setInvoice(item);
    setAmount(item.balance);
  };
  return (
    <Box data-testid="tenant-invoices-page">
      <PageHeader
        eyebrow="Tenant portal"
        title="Rent & invoices"
        description="Review amounts due and complete payments securely."
      />
      {list.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(list.error)}
        </Alert>
      )}
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Billing period</TableCell>
              <TableCell>Due date</TableCell>
              <TableCell align="right">Rent</TableCell>
              <TableCell align="right">Paid</TableCell>
              <TableCell align="right">Balance</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(list.data?.items ?? []).map((item) => (
              <TableRow key={item.id} hover>
                <TableCell>
                  <Typography fontWeight={650}>
                    {monthName(item.month)} {item.year}
                  </Typography>
                </TableCell>
                <TableCell>{formatDate(item.dueDate)}</TableCell>
                <TableCell align="right">{formatMoney(item.rentAmount)}</TableCell>
                <TableCell align="right">{formatMoney(item.paidAmount)}</TableCell>
                <TableCell align="right">{formatMoney(item.balance)}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={humanizeEnum(item.status)}
                    color={
                      item.status === 'PAID'
                        ? 'success'
                        : item.status === 'OVERDUE'
                          ? 'error'
                          : 'warning'
                    }
                  />
                </TableCell>
                <TableCell align="right">
                  {item.status !== 'PAID' && (
                    <Button size="small" startIcon={<PaymentIcon />} onClick={() => start(item)}>
                      Pay now
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!list.isLoading && !list.data?.items.length && (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 7, color: 'text.secondary' }}>
                  No invoices have been issued yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={list.data?.total ?? 0}
          page={page}
          rowsPerPage={limit}
          rowsPerPageOptions={[10, 20, 50]}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={(event) => {
            setLimit(Number(event.target.value));
            setPage(0);
          }}
        />
      </TableContainer>
      <Dialog
        open={invoice !== null}
        onClose={() => !pay.isPending && setInvoice(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Pay invoice</DialogTitle>
        <DialogContent>
          {pay.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(pay.error)}
            </Alert>
          )}
          <Typography color="text.secondary" mb={1}>
            {invoice ? `${monthName(invoice.month)} ${invoice.year}` : ''}
          </Typography>
          <TextField
            fullWidth
            margin="normal"
            type="number"
            label="Amount"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputProps={{ step: '0.01', min: '0.01' }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInvoice(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={pay.isPending || !amount || Number(amount) <= 0}
            onClick={() => pay.mutate()}
          >
            Continue to secure checkout
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
