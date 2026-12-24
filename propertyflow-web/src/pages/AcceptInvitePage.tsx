import { Alert, Button, Card, CardContent, Container, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { post } from '../api/client';
import { errorMessage } from '../utils/errors';

export default function AcceptInvitePage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await post('/invitations/accept', { token, password, email: email || undefined });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Container maxWidth="xs" sx={{ mt: 12 }}>
      <Card>
        <CardContent component="form" onSubmit={(e: FormEvent) => void submit(e)}>
          <Typography variant="h5" gutterBottom>Activate your account</Typography>
          {done ? (
            <Alert severity="success">
              Account created. Sign in on the PropertyFlow mobile app, or <Link to="/login">here</Link>.
            </Alert>
          ) : (
            <>
              {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
              <TextField fullWidth margin="normal" type="email" label="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
              <TextField
                fullWidth
                margin="normal"
                type="password"
                label="Password"
                helperText="8-72 characters with upper, lower, digit and special character"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="submit" variant="contained" fullWidth disabled={!token || !password} sx={{ mt: 2 }}>
                Create account
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </Container>
  );
}
