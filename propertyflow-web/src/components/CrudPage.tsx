import AddIcon from '@mui/icons-material/Add';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { del, get, patch, post } from '../api/client';
import type { Paginated } from '../types';
import { ApiError, errorMessage, toApiError } from '../utils/errors';
import PageHeader from './PageHeader';

export type Row = Record<string, unknown> & { id: string };

export interface Option {
  value: string;
  label: string;
}

export interface FieldDef {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'select' | 'multiline';
  required?: boolean;
  options?: Option[];
  remote?: { path: string; toOption: (row: Row) => Option; params?: Record<string, unknown> };
  createOnly?: boolean;
  step?: string;
}

export interface ColumnDef {
  header: string;
  render: (row: Row) => ReactNode;
}

interface Props {
  testId: string;
  title: string;
  singular: string;
  path: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  params?: Record<string, unknown>;
  canEdit?: boolean;
  canDelete?: boolean;
  canCreate?: boolean;
  rowActions?: (row: Row, refresh: () => void) => ReactNode;
}

function RemoteOptions({ field, values, onChange, error }: FieldProps) {
  const remote = field.remote;
  const { data } = useQuery({
    queryKey: ['options', remote?.path, remote?.params],
    queryFn: () => get<Paginated<Row>>(remote?.path ?? '', { limit: 100, ...remote?.params }),
    enabled: Boolean(remote),
  });
  const options = (data?.items ?? []).map((r) =>
    remote ? remote.toOption(r) : { value: '', label: '' },
  );
  return (
    <SelectField
      field={field}
      options={options}
      values={values}
      onChange={onChange}
      error={error}
    />
  );
}

interface FieldProps {
  field: FieldDef;
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
  error?: string;
}

function SelectField({
  field,
  options,
  values,
  onChange,
  error,
}: FieldProps & { options: Option[] }) {
  return (
    <TextField
      select
      fullWidth
      required={field.required}
      label={field.label}
      value={values[field.name] ?? ''}
      onChange={(e) => onChange(field.name, e.target.value)}
      error={Boolean(error)}
      helperText={error}
    >
      {!field.required && <MenuItem value="">None</MenuItem>}
      {options.map((o) => (
        <MenuItem key={o.value} value={o.value}>
          {o.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

function FormField(props: FieldProps) {
  const { field, values, onChange, error } = props;
  if (field.remote) return <RemoteOptions {...props} />;
  if (field.type === 'select') return <SelectField {...props} options={field.options ?? []} />;
  return (
    <TextField
      fullWidth
      required={field.required}
      label={field.label}
      type={field.type === 'multiline' ? 'text' : (field.type ?? 'text')}
      multiline={field.type === 'multiline'}
      minRows={field.type === 'multiline' ? 2 : undefined}
      value={values[field.name] ?? ''}
      onChange={(e) => onChange(field.name, e.target.value)}
      error={Boolean(error)}
      helperText={error}
      InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
      inputProps={field.type === 'number' ? { step: field.step ?? 'any' } : undefined}
    />
  );
}

export default function CrudPage({
  testId,
  title,
  singular,
  path,
  columns,
  fields,
  params,
  canEdit = true,
  canDelete = true,
  canCreate = true,
  rowActions,
}: Props) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [dialog, setDialog] = useState<{ mode: 'create' | 'edit'; row?: Row } | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const listKey = ['crud', path, params, debounced, page, limit];
  const list = useQuery({
    queryKey: listKey,
    queryFn: () =>
      get<Paginated<Row>>(path, { page: page + 1, limit, search: debounced, ...params }),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['crud'] });

  const save = useMutation({
    mutationFn: () => {
      const editing = dialog?.mode === 'edit';
      const body = Object.fromEntries(
        fields
          .filter((f) => !(editing && f.createOnly))
          .map((f) => [f.name, values[f.name] ?? ''] as const)
          .filter(([, v]) => v !== '')
          .map(
            ([n, v]) =>
              [n, fields.find((f) => f.name === n)?.step === '1' ? Number(v) : v] as const,
          ),
      );
      return editing && dialog?.row ? patch(`${path}/${dialog.row.id}`, body) : post(path, body);
    },
    onSuccess: () => {
      setDialog(null);
      refresh();
    },
    onError: (e) => setFormError(toApiError(e)),
  });

  const open = (mode: 'create' | 'edit', row?: Row) => {
    const initial: Record<string, string> = {};
    for (const f of fields) {
      const raw = row?.[f.name];
      const text = raw === null || raw === undefined ? '' : String(raw);
      initial[f.name] = f.type === 'date' ? text.slice(0, 10) : text;
    }
    setValues(initial);
    setFormError(null);
    setDialog({ mode, row });
  };

  const remove = async (row: Row) => {
    if (!window.confirm(`Delete this ${singular}?`)) return;
    setActionError(null);
    try {
      await del(`${path}/${row.id}`);
      refresh();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  const visibleFields = fields.filter((f) => !(dialog?.mode === 'edit' && f.createOnly));

  return (
    <Box data-testid={testId}>
      <PageHeader
        eyebrow="Property operations"
        title={title}
        actions={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={`Search ${title.toLowerCase()}`}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 220 } }}
            />
            {canCreate && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => open('create')}>
                Add {singular}
              </Button>
            )}
          </Box>
        }
      />
      {list.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(list.error)}
        </Alert>
      )}
      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {actionError}
        </Alert>
      )}
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c.header}>{c.header}</TableCell>
              ))}
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(list.data?.items ?? []).map((row) => (
              <TableRow key={row.id} hover>
                {columns.map((c) => (
                  <TableCell key={c.header}>{c.render(row)}</TableCell>
                ))}
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {rowActions?.(row, refresh)}
                  {canEdit && (
                    <Button size="small" onClick={() => open('edit', row)}>
                      Edit
                    </Button>
                  )}
                  {canDelete && (
                    <Button size="small" color="error" onClick={() => void remove(row)}>
                      Delete
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!list.isLoading && (list.data?.items.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length + 1} align="center">
                  No records found.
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
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => {
            setLimit(Number(e.target.value));
            setPage(0);
          }}
        />
      </TableContainer>

      <Dialog open={dialog !== null} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {dialog?.mode === 'edit' ? 'Edit' : 'Add'} {singular}
        </DialogTitle>
        <DialogContent>
          {formError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {formError.message}
              {formError.details.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {formError.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </Alert>
          )}
          <Grid container spacing={2} sx={{ mt: 0 }}>
            {visibleFields.map((f) => (
              <Grid item xs={12} sm={f.type === 'multiline' ? 12 : 6} key={f.name}>
                <FormField
                  field={f}
                  values={values}
                  onChange={(n, v) => setValues((prev) => ({ ...prev, [n]: v }))}
                  error={formError?.fieldErrors[f.name]}
                />
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
