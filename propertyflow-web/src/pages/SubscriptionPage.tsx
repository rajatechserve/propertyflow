import { Alert, Box, Button, Card, CardContent, Chip, Grid, LinearProgress, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post } from '../api/client';
import { errorMessage } from '../utils/errors';
import { formatDate, formatMoney, humanizeEnum } from '../utils/format';
import { openCheckout, type CheckoutOrder } from '../utils/razorpay';

interface Plan {
  id: string;
  name: string;
  description?: string | null;
  monthlyPrice: string;
  annualPrice?: string | null;
  maxProperties?: number | null;
  maxUnits?: number | null;
}

interface CurrentSubscription {
  status: string;
  trialEndsAt?: string | null;
  renewsAt?: string | null;
  plan: Plan;
  usage: { properties: number; units: number };
}

function Usage({ label, used, max }: { label: string; used: number; max?: number | null }) {
  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="body2">
        {label}: {used} / {max ?? 'Unlimited'}
      </Typography>
      {max ? <LinearProgress variant="determinate" value={Math.min(100, (used / max) * 100)} /> : null}
    </Box>
  );
}

export default function SubscriptionPage() {
  const current = useQuery({ queryKey: ['subscription'], queryFn: () => get<CurrentSubscription>('/subscriptions/current') });
  const plans = useQuery({ queryKey: ['plans'], queryFn: () => get<Plan[]>('/subscriptions/plans') });
  const qc = useQueryClient();
  const upgrade = useMutation({
    mutationFn: async (planId: string) => {
      const order = await post<CheckoutOrder>('/subscriptions/checkout', { planId });
      const result = await openCheckout(order, 'PropertyFlow', 'Subscription');
      if (result) await post('/subscriptions/verify', result);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['subscription'] }),
  });
  const cancel = useMutation({
    mutationFn: () => post('/subscriptions/cancel'),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['subscription'] }),
  });

  return (
    <Box data-testid="subscription-page">
      <Typography variant="h5" sx={{ mb: 2 }}>
        Subscription
      </Typography>
      {current.error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(current.error)}</Alert>}
      {(upgrade.error || cancel.error) && (
        <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(upgrade.error ?? cancel.error)}</Alert>
      )}
      {current.data && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6">
              {current.data.plan.name} <Chip size="small" label={humanizeEnum(current.data.status)} />
            </Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
              {current.data.trialEndsAt
                ? `Trial ends ${formatDate(current.data.trialEndsAt)}`
                : `Renews ${formatDate(current.data.renewsAt)}`}
            </Typography>
            <Usage label="Properties" used={current.data.usage.properties} max={current.data.plan.maxProperties} />
            <Usage label="Units" used={current.data.usage.units} max={current.data.plan.maxUnits} />
            {current.data.status !== 'CANCELED' && (
              <Button color="error" size="small" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                Cancel subscription
              </Button>
            )}          </CardContent>
        </Card>
      )}
      <Grid container spacing={2}>
        {(plans.data ?? []).map((p) => (
          <Grid item xs={12} sm={6} md={3} key={p.id}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="h6">{p.name}</Typography>
                <Typography variant="h5">{formatMoney(p.monthlyPrice)}/mo</Typography>
                <Typography variant="body2">{p.description}</Typography>
                <Typography variant="caption">
                  {p.maxProperties ?? 'Unlimited'} properties · {p.maxUnits ?? 'Unlimited'} units
                </Typography>
                {Number(p.monthlyPrice) > 0 && p.id !== current.data?.plan.id && (
                  <Button size="small" variant="contained" sx={{ mt: 1 }} disabled={upgrade.isPending} onClick={() => upgrade.mutate(p.id)}>
                    Choose plan
                  </Button>
                )}
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
