import { Alert, Box, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { get } from '../api/client';
import type { Paginated, Payment } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, fullName, humanizeEnum, monthName } from '../utils/format';

export default function PaymentsPage() {
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const list = useQuery({
    queryKey: ['payments', page, limit],
    queryFn: () => get<Paginated<Payment>>('/payments', { page: page + 1, limit }),
  });

  return (
    <Box data-testid="payments-page">
      <Typography variant="h5" gutterBottom>
        Payments
      </Typography>
      {list.error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(list.error)}</Alert>}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Tenant</TableCell>
              <TableCell>Invoice period</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Mode</TableCell>
              <TableCell>Reference</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(list.data?.items ?? []).map((p) => (
              <TableRow key={p.id} hover>
                <TableCell>{formatDate(p.paymentDate)}</TableCell>
                <TableCell>{fullName(p.invoice?.agreement?.tenant as never)}</TableCell>
                <TableCell>{p.invoice ? `${monthName(p.invoice.month)} ${p.invoice.year}` : ''}</TableCell>
                <TableCell align="right">{formatMoney(p.amountPaid)}</TableCell>
                <TableCell>{humanizeEnum(p.paymentMode)}</TableCell>
                <TableCell>{p.referenceNumber ?? ''}</TableCell>
              </TableRow>
            ))}
            {!list.isLoading && (list.data?.items.length ?? 0) === 0 && (
              <TableRow><TableCell colSpan={6} align="center">No payments found.</TableCell></TableRow>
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
    </Box>
  );
}
