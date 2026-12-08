import { Alert, Box, Button, Card, CardContent, Container, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useNavigate } from 'react-router-dom';
import { post } from '../api/client';
import { setSession } from '../store/authSlice';
import type { RootState } from '../store/store';
import type { LoginResult } from '../types';
import { errorMessage } from '../utils/errors';

export default function LoginPage() {
  const token = useSelector((s: RootState) => s.auth.token);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (token) return <Navigate to="/dashboard" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await post<LoginResult>('/auth/login', { email, password });
      dispatch(setSession({ token: result.accessToken, user: result.user }));
      navigate('/dashboard', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Container maxWidth="xs" sx={{ mt: 12 }}>
      <Card>
        <CardContent>
          <Typography variant="h5" gutterBottom>
            PropertyFlow
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Sign in to manage your rental properties.
          </Typography>
          <Box component="form" onSubmit={(e) => void submit(e)} noValidate>
            {error && (
              <Alert severity="error" data-testid="login-error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            <TextField
              label="Email"
              type="email"
              fullWidth
              margin="normal"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              inputProps={{ 'data-testid': 'login-email' }}
            />
            <TextField
              label="Password"
              type="password"
              fullWidth
              margin="normal"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              inputProps={{ 'data-testid': 'login-password' }}
            />
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={busy || !email || !password}
              sx={{ mt: 2 }}
              data-testid="login-submit"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Container>
  );
}
