import HomeWorkIcon from '@mui/icons-material/HomeWork';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import ReceiptIcon from '@mui/icons-material/Receipt';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { get } from '../api/client';
import PageHeader from '../components/PageHeader';
import type { Invoice, Paginated } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, monthName } from '../utils/format';

interface PortalProfile {
  tenant: { firstName: string; lastName: string; email?: string | null };
  agreement?: {
    monthlyRent: string;
    securityDeposit: string;
    endDate: string;
    property: { propertyName: string; address: string; city: string };
    unit: { unitNumber: string };
  } | null;
}

export default function TenantDashboardPage() {
  const profile = useQuery({
    queryKey: ['portal-me'],
    queryFn: () => get<PortalProfile>('/portal/me'),
  });
  const invoices = useQuery({
    queryKey: ['portal-invoices-preview'],
    queryFn: () => get<Paginated<Invoice>>('/portal/invoices', { page: 1, limit: 3 }),
  });
  const agreement = profile.data?.agreement;
  const outstanding = (invoices.data?.items ?? []).reduce(
    (sum, invoice) => sum + Number(invoice.balance || 0),
    0,
  );
  return (
    <Box data-testid="tenant-dashboard-page">
      <PageHeader
        eyebrow="Tenant portal"
        title={`Welcome${profile.data ? `, ${profile.data.tenant.firstName}` : ''}`}
        description="Your home, rent activity and service requests in one place."
      />
      {profile.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(profile.error)}
        </Alert>
      )}
      <Grid container spacing={2}>
        <Grid item xs={12} lg={7}>
          <Card sx={{ overflow: 'hidden', height: '100%' }}>
            <Box
              sx={{
                p: { xs: 3, md: 4 },
                color: 'white',
                background: 'linear-gradient(135deg, #2446C3 0%, #315BE8 55%, #12A594 140%)',
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Box
                  sx={{
                    width: 54,
                    height: 54,
                    borderRadius: 3,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'rgba(255,255,255,.16)',
                  }}
                >
                  <HomeWorkIcon />
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ opacity: 0.75 }}>
                    YOUR RENTAL HOME
                  </Typography>
                  <Typography variant="h5">
                    {profile.isLoading ? (
                      <Skeleton width={220} />
                    ) : (
                      (agreement?.property.propertyName ?? 'No active agreement')
                    )}
                  </Typography>
                </Box>
              </Stack>
              {agreement && (
                <Stack direction="row" spacing={1} mt={3} alignItems="flex-start">
                  <LocationOnIcon fontSize="small" />
                  <Typography variant="body2">
                    Unit {agreement.unit.unitNumber} · {agreement.property.address},{' '}
                    {agreement.property.city}
                  </Typography>
                </Stack>
              )}
            </Box>
            <CardContent sx={{ p: 3 }}>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Monthly rent
                  </Typography>
                  <Typography variant="h5">
                    {agreement ? formatMoney(agreement.monthlyRent) : '—'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Lease ends
                  </Typography>
                  <Typography variant="h6">
                    {agreement ? formatDate(agreement.endDate) : '—'}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} lg={5}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: 2.5,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'warning.light',
                    color: 'warning.dark',
                  }}
                >
                  <ReceiptIcon />
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    OUTSTANDING RENT
                  </Typography>
                  <Typography variant="h5">{formatMoney(outstanding.toFixed(2))}</Typography>
                </Box>
              </Stack>
              <Typography color="text.secondary" variant="body2" mt={2} mb={2.5}>
                Review your recent invoices and pay securely online.
              </Typography>
              <Button component={Link} to="/portal/invoices" variant="contained">
                View invoices
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <Card sx={{ mt: 2 }}>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Box>
              <Typography variant="h6">Recent invoices</Typography>
              <Typography variant="body2" color="text.secondary">
                Your latest rent statements
              </Typography>
            </Box>
            <Button component={Link} to="/portal/invoices">
              View all
            </Button>
          </Stack>
          {(invoices.data?.items ?? []).map((invoice) => (
            <Stack
              key={invoice.id}
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              py={1.5}
              sx={{ borderTop: 1, borderColor: 'divider' }}
            >
              <Box>
                <Typography fontWeight={650}>
                  {monthName(invoice.month)} {invoice.year}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Due {formatDate(invoice.dueDate)}
                </Typography>
              </Box>
              <Stack direction="row" spacing={2} alignItems="center">
                <Typography fontWeight={700}>{formatMoney(invoice.balance)}</Typography>
                <Chip
                  size="small"
                  label={invoice.status}
                  color={
                    invoice.status === 'PAID'
                      ? 'success'
                      : invoice.status === 'OVERDUE'
                        ? 'error'
                        : 'warning'
                  }
                />
              </Stack>
            </Stack>
          ))}
          {!invoices.isLoading && !invoices.data?.items.length && (
            <Typography color="text.secondary" py={4} textAlign="center">
              No invoices yet.
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
