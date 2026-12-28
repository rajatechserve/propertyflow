import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, patch, post } from '../api/client';
import PageHeader from '../components/PageHeader';
import type { Paginated } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, humanizeEnum } from '../utils/format';

interface Plan {
  id: string;
  name: string;
  description?: string | null;
  monthlyPrice: string;
  annualPrice?: string | null;
  maxProperties?: number | null;
  maxUnits?: number | null;
  isActive: boolean;
}
interface Organization {
  id: string;
  name: string;
  slug: string;
}
interface Owner {
  id: string;
  email: string;
  fullName?: string | null;
}
interface Subscription {
  id: string;
  status: string;
  trialEndsAt?: string | null;
  renewsAt?: string | null;
  startsAt: string;
  plan: Plan;
  organization: Organization & { users: { user: Owner }[] };
}
const STATUSES = ['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'EXPIRED'];
const blankPlan = {
  name: '',
  description: '',
  monthlyPrice: '',
  annualPrice: '',
  maxProperties: '',
  maxUnits: '',
  isActive: true,
};
const blankSubscription = {
  organizationId: '',
  ownerUserId: '',
  planId: '',
  status: 'TRIALING',
  trialEndsAt: '',
  renewsAt: '',
};

export default function AdminSubscriptionsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [planEditing, setPlanEditing] = useState<Plan | null | undefined>(undefined);
  const [planForm, setPlanForm] = useState(blankPlan);
  const [subscriptionEditing, setSubscriptionEditing] = useState<Subscription | null | undefined>(
    undefined,
  );
  const [subscriptionForm, setSubscriptionForm] = useState(blankSubscription);
  const plans = useQuery({
    queryKey: ['admin-plans', search, page, limit],
    queryFn: () =>
      get<Paginated<Plan>>('/admin/subscription-plans', { page: page + 1, limit, search }),
  });
  const subscriptions = useQuery({
    queryKey: ['admin-subscriptions', search, page, limit],
    queryFn: () =>
      get<Paginated<Subscription>>('/admin/subscriptions', { page: page + 1, limit, search }),
  });
  const allPlans = useQuery({
    queryKey: ['admin-plan-options'],
    queryFn: () => get<Paginated<Plan>>('/admin/subscription-plans', { page: 1, limit: 100 }),
  });
  const organizations = useQuery({
    queryKey: ['admin-organizations'],
    queryFn: () => get<Paginated<Organization>>('/admin/organizations', { page: 1, limit: 100 }),
  });
  const owners = useQuery({
    queryKey: ['admin-owner-options'],
    queryFn: () =>
      get<Paginated<Owner & { status: string }>>('/admin/users', {
        page: 1,
        limit: 100,
        role: 'MANAGER',
        status: 'ACTIVE',
      }),
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin-plans'] });
    void qc.invalidateQueries({ queryKey: ['admin-subscriptions'] });
    void qc.invalidateQueries({ queryKey: ['admin-plan-options'] });
  };
  const savePlan = useMutation({
    mutationFn: () => {
      const body = {
        name: planForm.name,
        description: planForm.description || undefined,
        monthlyPrice: planForm.monthlyPrice,
        annualPrice: planForm.annualPrice || undefined,
        maxProperties: planForm.maxProperties ? Number(planForm.maxProperties) : undefined,
        maxUnits: planForm.maxUnits ? Number(planForm.maxUnits) : undefined,
        isActive: planForm.isActive,
      };
      return planEditing
        ? patch(`/admin/subscription-plans/${planEditing.id}`, body)
        : post('/admin/subscription-plans', body);
    },
    onSuccess: () => {
      setPlanEditing(undefined);
      refresh();
    },
  });
  const saveSubscription = useMutation({
    mutationFn: () => {
      const body = {
        planId: subscriptionForm.planId,
        status: subscriptionForm.status,
        trialEndsAt: subscriptionForm.trialEndsAt
          ? new Date(subscriptionForm.trialEndsAt).toISOString()
          : undefined,
        renewsAt: subscriptionForm.renewsAt
          ? new Date(subscriptionForm.renewsAt).toISOString()
          : undefined,
        ownerUserId: subscriptionForm.ownerUserId || undefined,
        ...(subscriptionEditing ? {} : { organizationId: subscriptionForm.organizationId }),
      };
      return subscriptionEditing
        ? patch(`/admin/subscriptions/${subscriptionEditing.id}`, body)
        : post('/admin/subscriptions', body);
    },
    onSuccess: () => {
      setSubscriptionEditing(undefined);
      refresh();
    },
  });
  const openPlan = (plan?: Plan) => {
    setPlanEditing(plan ?? null);
    setPlanForm(
      plan
        ? {
            name: plan.name,
            description: plan.description ?? '',
            monthlyPrice: plan.monthlyPrice,
            annualPrice: plan.annualPrice ?? '',
            maxProperties: plan.maxProperties?.toString() ?? '',
            maxUnits: plan.maxUnits?.toString() ?? '',
            isActive: plan.isActive,
          }
        : blankPlan,
    );
  };
  const openSubscription = (subscription?: Subscription) => {
    setSubscriptionEditing(subscription ?? null);
    setSubscriptionForm(
      subscription
        ? {
            organizationId: subscription.organization.id,
            ownerUserId: subscription.organization.users[0]?.user.id ?? '',
            planId: subscription.plan.id,
            status: subscription.status,
            trialEndsAt: subscription.trialEndsAt?.slice(0, 10) ?? '',
            renewsAt: subscription.renewsAt?.slice(0, 10) ?? '',
          }
        : blankSubscription,
    );
  };
  const switchTab = (_: unknown, next: number) => {
    setTab(next);
    setPage(0);
    setSearch('');
  };
  return (
    <Box data-testid="admin-subscriptions-page">
      <PageHeader
        eyebrow="Platform administration"
        title="Subscription management"
        description="Configure commercial plans and manage subscriptions for property owner organizations."
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => (tab === 0 ? openSubscription() : openPlan())}
          >
            {tab === 0 ? 'Assign subscription' : 'Create plan'}
          </Button>
        }
      />
      <Tabs value={tab} onChange={switchTab} sx={{ mb: 2 }}>
        <Tab label="Owner subscriptions" />
        <Tab label="Plans & pricing" />
      </Tabs>
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <TextField
          fullWidth
          label={tab === 0 ? 'Search organizations' : 'Search plans'}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
          }}
        />
      </Paper>
      {tab === 0 ? (
        <>
          {subscriptions.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(subscriptions.error)}
            </Alert>
          )}
          <TableContainer component={Paper} variant="outlined">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Organization & owner</TableCell>
                  <TableCell>Plan</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Renewal</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(subscriptions.data?.items ?? []).map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell>
                      <Typography fontWeight={650}>{item.organization.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.organization.users[0]?.user.fullName ||
                          item.organization.users[0]?.user.email ||
                          'No owner assigned'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {item.plan.name}
                      <Typography variant="caption" display="block" color="text.secondary">
                        {formatMoney(item.plan.monthlyPrice)}/month
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={humanizeEnum(item.status)}
                        color={
                          ['ACTIVE', 'TRIALING'].includes(item.status)
                            ? 'success'
                            : item.status === 'PAST_DUE'
                              ? 'warning'
                              : 'default'
                        }
                      />
                    </TableCell>
                    <TableCell>{formatDate(item.renewsAt || item.trialEndsAt)}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        startIcon={<EditIcon />}
                        onClick={() => openSubscription(item)}
                      >
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!subscriptions.isLoading && !subscriptions.data?.items.length && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                      No subscriptions found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={subscriptions.data?.total ?? 0}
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
        </>
      ) : (
        <>
          {plans.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(plans.error)}
            </Alert>
          )}
          <Grid container spacing={2}>
            {(plans.data?.items ?? []).map((plan) => (
              <Grid item xs={12} md={6} lg={4} key={plan.id}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between">
                      <Box>
                        <Typography variant="h6">{plan.name}</Typography>
                        <Chip
                          size="small"
                          label={plan.isActive ? 'Active' : 'Archived'}
                          color={plan.isActive ? 'success' : 'default'}
                          sx={{ mt: 0.75 }}
                        />
                      </Box>
                      <Button size="small" startIcon={<EditIcon />} onClick={() => openPlan(plan)}>
                        Edit
                      </Button>
                    </Stack>
                    <Typography variant="h4" sx={{ mt: 2 }}>
                      {formatMoney(plan.monthlyPrice)}
                      <Typography component="span" variant="body2" color="text.secondary">
                        {' '}
                        / month
                      </Typography>
                    </Typography>
                    <Typography color="text.secondary" sx={{ minHeight: 48, mt: 1 }}>
                      {plan.description || 'No description provided.'}
                    </Typography>
                    <Typography variant="body2" fontWeight={600} mt={2}>
                      {plan.maxProperties ?? 'Unlimited'} properties ·{' '}
                      {plan.maxUnits ?? 'Unlimited'} units
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </>
      )}
      <Dialog
        open={planEditing !== undefined}
        onClose={() => setPlanEditing(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{planEditing ? 'Edit plan' : 'Create subscription plan'}</DialogTitle>
        <DialogContent>
          {savePlan.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(savePlan.error)}
            </Alert>
          )}
          <Grid container spacing={2} mt={0}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                required
                label="Plan name"
                value={planForm.name}
                onChange={(event) => setPlanForm({ ...planForm, name: event.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                minRows={2}
                label="Description"
                value={planForm.description}
                onChange={(event) => setPlanForm({ ...planForm, description: event.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                required
                type="number"
                label="Monthly price"
                value={planForm.monthlyPrice}
                onChange={(event) => setPlanForm({ ...planForm, monthlyPrice: event.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="number"
                label="Annual price"
                value={planForm.annualPrice}
                onChange={(event) => setPlanForm({ ...planForm, annualPrice: event.target.value })}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="number"
                label="Property limit"
                value={planForm.maxProperties}
                onChange={(event) =>
                  setPlanForm({ ...planForm, maxProperties: event.target.value })
                }
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                type="number"
                label="Unit limit"
                value={planForm.maxUnits}
                onChange={(event) => setPlanForm({ ...planForm, maxUnits: event.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={planForm.isActive}
                    onChange={(_, checked) => setPlanForm({ ...planForm, isActive: checked })}
                  />
                }
                label="Plan available to organizations"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPlanEditing(undefined)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={savePlan.isPending || !planForm.name || !planForm.monthlyPrice}
            onClick={() => savePlan.mutate()}
          >
            Save plan
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={subscriptionEditing !== undefined}
        onClose={() => setSubscriptionEditing(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {subscriptionEditing ? 'Edit subscription' : 'Assign subscription'}
        </DialogTitle>
        <DialogContent>
          {saveSubscription.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(saveSubscription.error)}
            </Alert>
          )}
          <Grid container spacing={2} mt={0}>
            {!subscriptionEditing && (
              <Grid item xs={12}>
                <TextField
                  select
                  fullWidth
                  required
                  label="Organization"
                  value={subscriptionForm.organizationId}
                  onChange={(event) =>
                    setSubscriptionForm({ ...subscriptionForm, organizationId: event.target.value })
                  }
                >
                  {(organizations.data?.items ?? []).map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                required
                label="Property owner"
                value={subscriptionForm.ownerUserId}
                onChange={(event) =>
                  setSubscriptionForm({ ...subscriptionForm, ownerUserId: event.target.value })
                }
              >
                {(owners.data?.items ?? []).map((item) => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.fullName || item.email}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                required
                label="Plan"
                value={subscriptionForm.planId}
                onChange={(event) =>
                  setSubscriptionForm({ ...subscriptionForm, planId: event.target.value })
                }
              >
                {(allPlans.data?.items ?? [])
                  .filter((item) => item.isActive || item.id === subscriptionForm.planId)
                  .map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                label="Status"
                value={subscriptionForm.status}
                onChange={(event) =>
                  setSubscriptionForm({ ...subscriptionForm, status: event.target.value })
                }
              >
                {STATUSES.map((status) => (
                  <MenuItem key={status} value={status}>
                    {humanizeEnum(status)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="date"
                label="Trial ends"
                InputLabelProps={{ shrink: true }}
                value={subscriptionForm.trialEndsAt}
                onChange={(event) =>
                  setSubscriptionForm({ ...subscriptionForm, trialEndsAt: event.target.value })
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="date"
                label="Renews on"
                InputLabelProps={{ shrink: true }}
                value={subscriptionForm.renewsAt}
                onChange={(event) =>
                  setSubscriptionForm({ ...subscriptionForm, renewsAt: event.target.value })
                }
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSubscriptionEditing(undefined)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              saveSubscription.isPending ||
              !subscriptionForm.ownerUserId ||
              !subscriptionForm.planId ||
              (!subscriptionEditing && !subscriptionForm.organizationId)
            }
            onClick={() => saveSubscription.mutate()}
          >
            Save subscription
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
