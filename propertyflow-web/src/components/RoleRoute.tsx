import { CircularProgress, Stack } from '@mui/material';
import { useSelector } from 'react-redux';
import { Navigate, Outlet } from 'react-router-dom';
import type { RootState } from '../store/store';
import type { Role } from '../types';

export function roleHome(role?: Role) {
  if (role === 'ADMIN') return '/admin/users';
  if (role === 'TENANT') return '/portal/dashboard';
  return '/dashboard';
}

export function RoleRoute({ allowed }: { allowed: Role[] }) {
  const user = useSelector((state: RootState) => state.auth.user);
  if (!user) {
    return (
      <Stack alignItems="center" justifyContent="center" minHeight="50vh">
        <CircularProgress aria-label="Loading your profile" />
      </Stack>
    );
  }
  return allowed.includes(user.role) ? <Outlet /> : <Navigate to={roleHome(user.role)} replace />;
}

export function RoleHome() {
  const user = useSelector((state: RootState) => state.auth.user);
  return <Navigate to={roleHome(user?.role)} replace />;
}
