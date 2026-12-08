import { Alert, Box, Button, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { download, get, saveBlob } from '../api/client';
import type { ReportRow, ReportType } from '../types';
import { errorMessage } from '../utils/errors';
import { filenameFromDisposition, formatCell, humanizeKey } from '../utils/format';

const TYPES: { value: ReportType; label: string }[] = [
  { value: 'collection', label: 'Collection' },
  { value: 'outstanding', label: 'Outstanding' },
  { value: 'property-performance', label: 'Property performance' },
];
const now = new Date();

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>('collection');
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [error, setError] = useState<string | null>(null);

  const params = { month: Number(month), year: Number(year) };
  const report = useQuery({
    queryKey: ['report', type, month, year],
    queryFn: () => get<ReportRow[]>(`/reports/${type}`, params),
  });

  const exportAs = async (format: 'pdf' | 'excel') => {
    setError(null);
    try {
      const { blob, disposition } = await download(`/reports/${type}/export`, { ...params, format });
      saveBlob(blob, filenameFromDisposition(disposition, `${type}.${format === 'pdf' ? 'pdf' : 'xlsx'}`));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const rows = report.data ?? [];
  const keys = Object.keys(rows[0] ?? {});

  return (
    <Box data-testid="reports-page">
      <Typography variant="h5" gutterBottom>
        Reports
      </Typography>
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField select size="small" label="Report" value={type} onChange={(e) => setType(e.target.value as ReportType)} sx={{ minWidth: 200 }}>
          {TYPES.map((t) => (
            <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
          ))}
        </TextField>
        <TextField size="small" type="number" label="Month" value={month} onChange={(e) => setMonth(e.target.value)} sx={{ width: 90 }} />
        <TextField size="small" type="number" label="Year" value={year} onChange={(e) => setYear(e.target.value)} sx={{ width: 110 }} />
        <Button variant="outlined" onClick={() => void exportAs('pdf')}>Export PDF</Button>
        <Button variant="outlined" onClick={() => void exportAs('excel')}>Export Excel</Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {report.error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(report.error)}</Alert>}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {keys.map((k) => (
                <TableCell key={k}>{humanizeKey(k)}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                {keys.map((k) => (
                  <TableCell key={k}>{formatCell(k, r[k])}</TableCell>
                ))}
              </TableRow>
            ))}
            {!report.isLoading && rows.length === 0 && (
              <TableRow><TableCell align="center">No data for this period.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
