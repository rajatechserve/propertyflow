import AddIcon from '@mui/icons-material/Add';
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
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, post } from '../api/client';
import PageHeader from '../components/PageHeader';
import type { Paginated } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate, humanizeEnum } from '../utils/format';

type RequestType = 'maintenance' | 'visitors';
interface RequestRow {
  id: string;
  status: string;
  title?: string;
  description?: string;
  priority?: string;
  visitorName?: string;
  mobileNumber?: string;
  purpose?: string;
  createdAt: string;
}
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function TenantRequestsPage({ type }: { type: RequestType }) {
  const qc = useQueryClient();
  const maintenance = type === 'maintenance';
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
    visitorName: '',
    mobileNumber: '',
    purpose: '',
  });
  const list = useQuery({
    queryKey: ['portal-requests', type],
    queryFn: () => get<Paginated<RequestRow>>(`/portal/${type}`, { page: 1, limit: 100 }),
  });
  const create = useMutation({
    mutationFn: () =>
      post(
        `/portal/${type}`,
        maintenance
          ? {
              title: values.title,
              description: values.description || undefined,
              priority: values.priority,
            }
          : {
              visitorName: values.visitorName,
              mobileNumber: values.mobileNumber || undefined,
              purpose: values.purpose || undefined,
            },
      ),
    onSuccess: () => {
      setOpen(false);
      setValues({
        title: '',
        description: '',
        priority: 'MEDIUM',
        visitorName: '',
        mobileNumber: '',
        purpose: '',
      });
      void qc.invalidateQueries({ queryKey: ['portal-requests', type] });
    },
  });
  return (
    <Box data-testid={`tenant-${type}-page`}>
      <PageHeader
        eyebrow="Tenant portal"
        title={maintenance ? 'Maintenance requests' : 'Expected visitors'}
        description={
          maintenance
            ? 'Report an issue and follow it through to resolution.'
            : 'Pre-register guests so your property team is ready.'
        }
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>
            {maintenance ? 'Report an issue' : 'Add visitor'}
          </Button>
        }
      />
      {list.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(list.error)}
        </Alert>
      )}
      <Grid container spacing={2}>
        {(list.data?.items ?? []).map((item) => (
          <Grid item xs={12} md={6} key={item.id}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Box
                  sx={{
                    display: 'flex',
                    gap: 2,
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <Box>
                    <Typography variant="h6">
                      {maintenance ? item.title : item.visitorName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {maintenance
                        ? `Submitted ${formatDate(item.createdAt)}`
                        : `${item.mobileNumber || 'No mobile'} · ${formatDate(item.createdAt)}`}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={humanizeEnum(item.status)}
                    color={
                      ['RESOLVED', 'CLOSED', 'CHECKED_OUT', 'EXPECTED'].includes(item.status)
                        ? 'success'
                        : 'warning'
                    }
                  />
                </Box>
                <Typography color="text.secondary" sx={{ mt: 2, minHeight: 40 }}>
                  {maintenance
                    ? item.description || 'No additional details.'
                    : item.purpose || 'No visit purpose provided.'}
                </Typography>
                {maintenance && item.priority && (
                  <Chip
                    variant="outlined"
                    size="small"
                    label={`${humanizeEnum(item.priority)} priority`}
                    sx={{ mt: 1 }}
                  />
                )}
              </CardContent>
            </Card>
          </Grid>
        ))}
        {!list.isLoading && !list.data?.items.length && (
          <Grid item xs={12}>
            <Card>
              <CardContent sx={{ py: 7, textAlign: 'center' }}>
                <Typography color="text.secondary">
                  {maintenance
                    ? 'You have no maintenance requests.'
                    : 'No visitors have been registered.'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
      <Dialog
        open={open}
        onClose={() => !create.isPending && setOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {maintenance ? 'Report a maintenance issue' : 'Register an expected visitor'}
        </DialogTitle>
        <DialogContent>
          {create.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(create.error)}
            </Alert>
          )}
          <Grid container spacing={2} mt={0}>
            {maintenance ? (
              <>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    required
                    label="Issue title"
                    value={values.title}
                    onChange={(event) => setValues({ ...values, title: event.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    fullWidth
                    label="Priority"
                    value={values.priority}
                    onChange={(event) => setValues({ ...values, priority: event.target.value })}
                  >
                    {priorities.map((priority) => (
                      <MenuItem value={priority} key={priority}>
                        {humanizeEnum(priority)}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    multiline
                    minRows={3}
                    label="Describe the issue"
                    value={values.description}
                    onChange={(event) => setValues({ ...values, description: event.target.value })}
                  />
                </Grid>
              </>
            ) : (
              <>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    required
                    label="Visitor name"
                    value={values.visitorName}
                    onChange={(event) => setValues({ ...values, visitorName: event.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Mobile number"
                    value={values.mobileNumber}
                    onChange={(event) => setValues({ ...values, mobileNumber: event.target.value })}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    label="Purpose of visit"
                    value={values.purpose}
                    onChange={(event) => setValues({ ...values, purpose: event.target.value })}
                  />
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={create.isPending || (maintenance ? !values.title : !values.visitorName)}
            onClick={() => create.mutate()}
          >
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
