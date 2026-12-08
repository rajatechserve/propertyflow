import { Alert, Box, CircularProgress, Grid, Paper, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { get } from '../api/client';
import { errorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';

interface Summary {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalTenants: number;
  expectedRent: string;
  collectedRent: string;
  pendingRent: string;
}

export default function DashboardPage() {
  const { data, error, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => get<Summary>('/dashboard'),
  });

  const cards: { label: string; value: string | number }[] = data
    ? [
        { label: 'Total Properties', value: data.totalProperties },
        { label: 'Total Units', value: data.totalUnits },
        { label: 'Occupied Units', value: data.occupiedUnits },
        { label: 'Vacant Units', value: data.vacantUnits },
        { label: 'Total Tenants', value: data.totalTenants },
        { label: 'Expected Rent', value: formatMoney(data.expectedRent) },
        { label: 'Collected Rent', value: formatMoney(data.collectedRent) },
        { label: 'Pending Rent', value: formatMoney(data.pendingRent) },
      ]
    : [];

  return (
    <Box data-testid="dashboard-page">
      <Typography variant="h5" gutterBottom>
        Dashboard
      </Typography>
      {isLoading && <CircularProgress aria-label="Loading dashboard" />}
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      <Grid container spacing={2}>
        {cards.map((c) => (
          <Grid item xs={12} sm={6} md={3} key={c.label}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="body2" color="text.secondary">
                {c.label}
              </Typography>
              <Typography variant="h5">{c.value}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
