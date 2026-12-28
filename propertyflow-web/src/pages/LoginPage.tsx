import ApartmentIcon from '@mui/icons-material/Apartment';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Grid,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useNavigate } from 'react-router-dom';
import { post } from '../api/client';
import { roleHome } from '../components/RoleRoute';
import { setSession } from '../store/authSlice';
import type { RootState } from '../store/store';
import type { LoginResult } from '../types';
import { errorMessage } from '../utils/errors';

export default function LoginPage() {
  const token = useSelector((state: RootState) => state.auth.token);
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (token) return <Navigate to={roleHome(user?.role)} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await post<LoginResult>('/auth/login', { email, password });
      dispatch(setSession({ token: result.accessToken, user: result.user }));
      navigate(roleHome(result.user.role), { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        position: 'relative',
        overflow: 'hidden',
        bgcolor: 'background.default',
        py: 5,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          width: 520,
          height: 520,
          borderRadius: '50%',
          top: -280,
          right: -140,
          background: 'radial-gradient(circle, rgba(49,91,232,.22), transparent 70%)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          width: 430,
          height: 430,
          borderRadius: '50%',
          bottom: -260,
          left: -140,
          background: 'radial-gradient(circle, rgba(18,165,148,.18), transparent 70%)',
        }}
      />
      <Container maxWidth="lg" sx={{ position: 'relative' }}>
        <Grid container spacing={{ xs: 4, md: 10 }} alignItems="center" justifyContent="center">
          <Grid item xs={12} md={6} sx={{ display: { xs: 'none', md: 'block' } }}>
            <Stack spacing={3}>
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 3,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'primary.main',
                    color: 'white',
                  }}
                >
                  <ApartmentIcon />
                </Box>
                <Typography variant="h5">PropertyFlow</Typography>
              </Stack>
              <Box>
                <Typography variant="h3" gutterBottom>
                  Every property.
                  <br />
                  One clear view.
                </Typography>
                <Typography color="text.secondary" fontSize={18}>
                  Run leases, collections, maintenance and tenant relationships from one calm,
                  connected workspace.
                </Typography>
              </Box>
              {[
                'Role-aware workspaces for admins, owners and tenants',
                'Live occupancy and rent collection insights',
                'Secure payments and subscription management',
              ].map((item) => (
                <Stack key={item} direction="row" spacing={1.25} alignItems="center">
                  <CheckCircleOutlineIcon color="secondary" fontSize="small" />
                  <Typography fontWeight={550}>{item}</Typography>
                </Stack>
              ))}
            </Stack>
          </Grid>
          <Grid item xs={12} sm={9} md={5}>
            <Card
              elevation={0}
              sx={{
                borderRadius: 4,
                p: { xs: 1, sm: 2 },
                boxShadow: (theme) =>
                  theme.palette.mode === 'light' ? '0 24px 70px rgba(24,32,51,.12)' : 'none',
              }}
            >
              <CardContent>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1.25}
                  sx={{ display: { md: 'none' }, mb: 3 }}
                >
                  <ApartmentIcon color="primary" />
                  <Typography variant="h6">PropertyFlow</Typography>
                </Stack>
                <Typography variant="h4" gutterBottom>
                  Welcome back
                </Typography>
                <Typography color="text.secondary" mb={3}>
                  Sign in to continue to your workspace.
                </Typography>
                <Box component="form" onSubmit={(event) => void submit(event)}>
                  {error && (
                    <Alert severity="error" data-testid="login-error" sx={{ mb: 2 }}>
                      {error}
                    </Alert>
                  )}
                  <TextField
                    label="Email address"
                    type="email"
                    fullWidth
                    margin="normal"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    inputProps={{ 'data-testid': 'login-email' }}
                  />
                  <TextField
                    label="Password"
                    type="password"
                    fullWidth
                    margin="normal"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    inputProps={{ 'data-testid': 'login-password' }}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={busy || !email || !password}
                    sx={{ mt: 2.5, py: 1.25 }}
                    data-testid="login-submit"
                  >
                    {busy ? 'Signing in…' : 'Sign in to PropertyFlow'}
                  </Button>
                </Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  textAlign="center"
                  mt={3}
                >
                  Your account and access level are managed by your organization.
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
