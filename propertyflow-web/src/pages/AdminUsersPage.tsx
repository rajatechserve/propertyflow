import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import {
  Alert,
  Box,
  Button,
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { get, patch, post } from '../api/client';
import PageHeader from '../components/PageHeader';
import type { Paginated, Role } from '../types';
import { roleLabel } from '../types';
import { errorMessage } from '../utils/errors';
import { formatDate } from '../utils/format';

interface Organization {
  id: string;
  name: string;
  slug: string;
}
interface AdminUser {
  id: string;
  email: string;
  fullName?: string | null;
  role: Role;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  organizationUsers: { id: string; organization: Organization }[];
}
const ROLES: Role[] = ['ADMIN', 'MANAGER', 'TENANT'];
const blank = {
  email: '',
  fullName: '',
  role: 'MANAGER' as Role,
  password: '',
  organizationId: '',
  isActive: true,
};

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [editing, setEditing] = useState<AdminUser | null | undefined>(undefined);
  const [form, setForm] = useState(blank);
  const list = useQuery({
    queryKey: ['admin-users', search, role, status, page, limit],
    queryFn: () =>
      get<Paginated<AdminUser>>('/admin/users', { page: page + 1, limit, search, role, status }),
  });
  const organizations = useQuery({
    queryKey: ['admin-organizations'],
    queryFn: () => get<Paginated<Organization>>('/admin/organizations', { page: 1, limit: 100 }),
  });
  const save = useMutation({
    mutationFn: () =>
      editing
        ? patch(`/admin/users/${editing.id}`, {
            fullName: form.fullName || undefined,
            role: form.role,
            isActive: form.isActive,
            organizationId: form.role === 'ADMIN' ? undefined : form.organizationId || undefined,
          })
        : post('/admin/users', {
            email: form.email,
            fullName: form.fullName || undefined,
            role: form.role,
            password: form.password,
            organizationId: form.role === 'ADMIN' ? undefined : form.organizationId || undefined,
          }),
    onSuccess: () => {
      setEditing(undefined);
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
  const open = (user?: AdminUser) => {
    setEditing(user ?? null);
    setForm(
      user
        ? {
            ...blank,
            fullName: user.fullName ?? '',
            role: user.role,
            organizationId: user.organizationUsers[0]?.organization.id ?? '',
            isActive: user.status === 'ACTIVE',
          }
        : blank,
    );
  };
  const isOwnerOrTenant = form.role !== 'ADMIN';

  return (
    <Box data-testid="admin-users-page">
      <PageHeader
        eyebrow="Platform administration"
        title="User management"
        description="Create and manage administrator, property owner and tenant accounts across organizations."
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => open()}>
            Add user
          </Button>
        }
      />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <TextField
            label="Search name or email"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            sx={{ flex: 1 }}
          />
          <TextField
            select
            label="Role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All roles</MenuItem>
            {ROLES.map((item) => (
              <MenuItem value={item} key={item}>
                {roleLabel(item)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="">All statuses</MenuItem>
            <MenuItem value="ACTIVE">Active</MenuItem>
            <MenuItem value="INACTIVE">Inactive</MenuItem>
          </TextField>
        </Stack>
      </Paper>
      {list.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(list.error)}
        </Alert>
      )}
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>User</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Organization</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Created</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(list.data?.items ?? []).map((item) => (
              <TableRow key={item.id} hover>
                <TableCell>
                  <Typography fontWeight={650}>{item.fullName || 'Unnamed user'}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.email}
                  </Typography>
                </TableCell>
                <TableCell>{roleLabel(item.role)}</TableCell>
                <TableCell>{item.organizationUsers[0]?.organization.name ?? 'Platform'}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={item.status}
                    color={item.status === 'ACTIVE' ? 'success' : 'default'}
                  />
                </TableCell>
                <TableCell>{formatDate(item.createdAt)}</TableCell>
                <TableCell align="right">
                  <Button size="small" startIcon={<EditIcon />} onClick={() => open(item)}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!list.isLoading && !list.data?.items.length && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                  No users found.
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
      <Dialog
        open={editing !== undefined}
        onClose={() => !save.isPending && setEditing(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{editing ? 'Edit user' : 'Add user'}</DialogTitle>
        <DialogContent>
          {save.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage(save.error)}
            </Alert>
          )}
          <Grid container spacing={2} sx={{ mt: 0 }}>
            {!editing && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
                  label="Email address"
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Full name"
                value={form.fullName}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                select
                required
                label="Role"
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value as Role })}
              >
                {ROLES.map((item) => (
                  <MenuItem value={item} key={item}>
                    {roleLabel(item)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            {!editing && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
                  label="Temporary password"
                  type="password"
                  helperText="Use upper/lowercase, a number and a special character."
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                />
              </Grid>
            )}
            {isOwnerOrTenant && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
                  select
                  label="Organization"
                  value={form.organizationId}
                  onChange={(event) => setForm({ ...form, organizationId: event.target.value })}
                >
                  {(organizations.data?.items ?? []).map((organization) => (
                    <MenuItem key={organization.id} value={organization.id}>
                      {organization.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            {editing && (
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.isActive}
                      onChange={(_, checked) => setForm({ ...form, isActive: checked })}
                    />
                  }
                  label="Account active"
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(undefined)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => save.mutate()}
            disabled={
              save.isPending ||
              (!editing && (!form.email || !form.password)) ||
              (isOwnerOrTenant && !form.organizationId)
            }
          >
            Save user
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
