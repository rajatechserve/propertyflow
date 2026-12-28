import ApartmentIcon from '@mui/icons-material/Apartment';
import HomeWorkIcon from '@mui/icons-material/HomeWork';
import PaymentsIcon from '@mui/icons-material/Payments';
import PeopleIcon from '@mui/icons-material/People';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Grid,
  Skeleton,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { get } from '../api/client';
import PageHeader from '../components/PageHeader';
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
  const width = 680;
  const height = 235;
  const pad = 34;
  const max = Math.max(
    1,
    ...trend.flatMap((point) => [Number(point.expected), Number(point.collected)]),
  );
  const slot = (width - pad * 2) / Math.max(1, trend.length);
  const bar = Math.min(30, slot / 3);
  const y = (value: number) => height - pad - (value / max) * (height - pad * 2);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label="Expected versus collected rent over recent months"
    >
      {[0.25, 0.5, 0.75, 1].map((tick) => (
        <line
          key={tick}
          x1={pad}
          x2={width - pad}
          y1={y(max * tick)}
          y2={y(max * tick)}
          stroke={theme.palette.divider}
          strokeDasharray="4 5"
        />
      ))}
      {trend.map((point, index) => {
        const x = pad + slot * index + slot / 2;
        return (
          <g key={`${point.year}-${point.month}`}>
            <rect
              x={x - bar - 2}
              y={y(Number(point.expected))}
              width={bar}
              height={height - pad - y(Number(point.expected))}
              rx="4"
              fill={theme.palette.action.selected}
            />
            <rect
              x={x + 2}
              y={y(Number(point.collected))}
              width={bar}
              height={height - pad - y(Number(point.collected))}
              rx="4"
              fill={theme.palette.primary.main}
            />
            <text
              x={x}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill={theme.palette.text.secondary}
            >
              {monthName(point.month).slice(0, 3)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Metric({
  label,
  value,
  icon,
  tone = 'primary',
  detail,
}: {
  label: string;
  value: string | number;
  icon: ReactElement;
  tone?: 'primary' | 'success' | 'warning';
  detail?: string;
}) {
  return (
    <Card>
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              {label}
            </Typography>
            <Typography variant="h5" sx={{ mt: 0.75 }}>
              {value}
            </Typography>
            {detail && (
              <Typography variant="caption" color="text.secondary">
                {detail}
              </Typography>
            )}
          </Box>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2.5,
              display: 'grid',
              placeItems: 'center',
              bgcolor:
                tone === 'success'
                  ? 'rgba(21,150,106,.12)'
                  : tone === 'warning'
                    ? 'rgba(217,139,36,.12)'
                    : 'rgba(49,91,232,.12)',
              color: `${tone}.main`,
            }}
          >
            {icon}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => get<Summary>('/dashboard') });
  const cards = query.data
    ? [
        {
          label: 'Properties',
          value: query.data.totalProperties,
          icon: <ApartmentIcon />,
          tone: 'primary' as const,
        },
        {
          label: 'Units',
          value: `${query.data.occupiedUnits} / ${query.data.totalUnits}`,
          icon: <HomeWorkIcon />,
          tone: 'success' as const,
          detail: 'occupied',
        },
        {
          label: 'Active tenants',
          value: query.data.totalTenants,
          icon: <PeopleIcon />,
          tone: 'primary' as const,
        },
        {
          label: 'Expected rent',
          value: formatMoney(query.data.expectedRent),
          icon: <TrendingUpIcon />,
          tone: 'primary' as const,
        },
        {
          label: 'Collected',
          value: formatMoney(query.data.collectedRent),
          icon: <PaymentsIcon />,
          tone: 'success' as const,
        },
        {
          label: 'Outstanding',
          value: formatMoney(query.data.pendingRent),
          icon: <WarningAmberIcon />,
          tone: 'warning' as const,
        },
      ]
    : [];
  const occupancy = query.data?.totalUnits
    ? Math.round((query.data.occupiedUnits / query.data.totalUnits) * 100)
    : 0;
  return (
    <Box data-testid="dashboard-page">
      <PageHeader
        eyebrow="Portfolio overview"
        title="Your property operations, at a glance"
        description="Track occupancy, collections and work that needs attention."
      />
      {query.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(query.error)}
        </Alert>
      )}
      <Grid container spacing={2}>
        {query.isLoading
          ? Array.from({ length: 6 }, (_, i) => (
              <Grid item xs={12} sm={6} lg={4} key={i}>
                <Skeleton variant="rounded" height={120} />
              </Grid>
            ))
          : cards.map((card) => (
              <Grid item xs={12} sm={6} lg={4} key={card.label}>
                <Metric {...card} />
              </Grid>
            ))}
      </Grid>
      {query.data && (
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} lg={8}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h6">Rent performance</Typography>
                <Typography variant="body2" color="text.secondary" mb={2}>
                  Expected and collected rent across recent billing periods.
                </Typography>
                <Stack direction="row" spacing={2} mb={1}>
                  <Legend color="action.selected" label="Expected" />
                  <Legend color="primary.main" label="Collected" />
                </Stack>
                {query.data.trend?.length ? (
                  <TrendChart trend={query.data.trend} />
                ) : (
                  <Typography color="text.secondary" py={8} textAlign="center">
                    No trend data yet.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} lg={4}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h6">Occupancy</Typography>
                <Typography variant="body2" color="text.secondary">
                  Current unit utilization
                </Typography>
                <Box
                  sx={{
                    position: 'relative',
                    width: 180,
                    height: 180,
                    mx: 'auto',
                    my: 2,
                    borderRadius: '50%',
                    background: `conic-gradient(#315BE8 ${occupancy}%, rgba(127,140,160,.18) 0)`,
                  }}
                >
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: 18,
                      bgcolor: 'background.paper',
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      textAlign: 'center',
                    }}
                  >
                    <Box>
                      <Typography variant="h4">{occupancy}%</Typography>
                      <Typography variant="caption" color="text.secondary">
                        occupied
                      </Typography>
                    </Box>
                  </Box>
                </Box>
                <Stack direction="row" justifyContent="space-around">
                  <Box textAlign="center">
                    <Typography variant="h6">{query.data.occupiedUnits}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Occupied
                    </Typography>
                  </Box>
                  <Box textAlign="center">
                    <Typography variant="h6">{query.data.vacantUnits}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Vacant
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Stack direction="row" alignItems="center" spacing={0.75}>
      <Box sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: color }} />
      <Typography variant="caption">{label}</Typography>
    </Stack>
  );
}
