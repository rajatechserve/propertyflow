import {
  Alert,
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { get } from '../api/client';
import PageHeader from '../components/PageHeader';
import type { Paginated, Payment } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, humanizeEnum } from '../utils/format';

export default function TenantPaymentsPage() {
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const list = useQuery({
    queryKey: ['portal-payments', page, limit],
    queryFn: () => get<Paginated<Payment>>('/portal/payments', { page: page + 1, limit }),
  });
  return (
    <Box data-testid="tenant-payments-page">
      <PageHeader
        eyebrow="Tenant portal"
        title="Payment history"
        description="A complete record of payments made toward your rent."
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
              <TableCell>Payment date</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Method</TableCell>
              <TableCell>Reference</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(list.data?.items ?? []).map((item) => (
              <TableRow key={item.id} hover>
                <TableCell>{formatDate(item.paymentDate)}</TableCell>
                <TableCell align="right">{formatMoney(item.amountPaid)}</TableCell>
                <TableCell>
                  <Chip size="small" variant="outlined" label={humanizeEnum(item.paymentMode)} />
                </TableCell>
                <TableCell>{item.referenceNumber || '—'}</TableCell>
              </TableRow>
            ))}
            {!list.isLoading && !list.data?.items.length && (
              <TableRow>
                <TableCell colSpan={4} align="center" sx={{ py: 7, color: 'text.secondary' }}>
                  No payment history yet.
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
    </Box>
  );
}
