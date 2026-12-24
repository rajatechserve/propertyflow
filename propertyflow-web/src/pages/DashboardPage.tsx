import { Alert, Box, CircularProgress, Grid, Paper, Typography, useTheme } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { get } from '../api/client';
import { errorMessage } from '../utils/errors';
import { formatMoney, monthName } from '../utils/format';

interface TrendPoint {
  month: number;
  year: number;
  expected: string;
  collected: string;
}

interface Summary {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalTenants: number;
  expectedRent: string;
  collectedRent: string;
  pendingRent: string;
  openMaintenance?: number;
  pendingVisitors?: number;
  trend?: TrendPoint[];
}

function TrendChart({ trend }: { trend: TrendPoint[] }) {
  const theme = useTheme();
  const width = 520;
  const height = 200;
  const pad = 28;
  const max = Math.max(1, ...trend.map((t) => Number(t.expected)), ...trend.map((t) => Number(t.collected)));
  const slot = (width - pad * 2) / Math.max(1, trend.length);
  const bar = Math.min(26, slot / 2.4);
  const y = (v: number) => height - pad - (v / max) * (height - pad * 2);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Expected versus collected rent, last months">
      <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke={theme.palette.divider} />
      {trend.map((t, i) => {
        const x = pad + slot * i + slot / 2;
        return (
          <g key={`${t.year}-${t.month}`}>
            <rect x={x - bar} y={y(Number(t.expected))} width={bar} height={height - pad - y(Number(t.expected))} fill={theme.palette.grey[500]} />
            <rect x={x} y={y(Number(t.collected))} width={bar} height={height - pad - y(Number(t.collected))} fill={theme.palette.primary.main} />
            <text x={x} y={height - 10} textAnchor="middle" fontSize="11" fill={theme.palette.text.secondary}>
              {monthName(t.month).slice(0, 3)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function OccupancyDonut({ occupied, vacant }: { occupied: number; vacant: number }) {
  const theme = useTheme();
  const total = occupied + vacant;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const share = total ? occupied / total : 0;
  return (
    <svg viewBox="0 0 140 140" width="100%" style={{ maxWidth: 200 }} role="img" aria-label="Occupancy">
      <circle cx="70" cy="70" r={radius} fill="none" stroke={theme.palette.grey[500]} strokeWidth="16" />
      <circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke={theme.palette.primary.main}
        strokeWidth="16"
        strokeDasharray={`${circumference * share} ${circumference}`}
        transform="rotate(-90 70 70)"
      />
      <text x="70" y="76" textAnchor="middle" fontSize="20" fill={theme.palette.text.primary}>
        {Math.round(share * 100)}%
      </text>
    </svg>
  );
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
        { label: 'Open Maintenance', value: data.openMaintenance ?? 0 },
        { label: 'Pending Visitors', value: data.pendingVisitors ?? 0 },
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
      {data && (
        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle1">Rent: expected vs collected</Typography>
              {data.trend && data.trend.length > 0 ? <TrendChart trend={data.trend} /> : <Typography variant="body2">No data yet.</Typography>}
            </Paper>
          </Grid>
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle1">Occupancy</Typography>
              <OccupancyDonut occupied={data.occupiedUnits} vacant={data.vacantUnits} />
            </Paper>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
