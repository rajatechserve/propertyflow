import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import ApartmentIcon from '@mui/icons-material/Apartment';
import AssessmentIcon from '@mui/icons-material/Assessment';
import BadgeIcon from '@mui/icons-material/Badge';
import BuildIcon from '@mui/icons-material/Build';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import DescriptionIcon from '@mui/icons-material/Description';
import GavelIcon from '@mui/icons-material/Gavel';
import HomeWorkIcon from '@mui/icons-material/HomeWork';
import LightModeIcon from '@mui/icons-material/LightMode';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PaymentsIcon from '@mui/icons-material/Payments';
import PeopleIcon from '@mui/icons-material/People';
import ReceiptIcon from '@mui/icons-material/Receipt';
import SupervisedUserCircleIcon from '@mui/icons-material/SupervisedUserCircle';
import {
  alpha,
  Alert,
  AppBar,
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactElement } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { get, post } from '../api/client';
import { clearSession, setUser } from '../store/authSlice';
import type { RootState } from '../store/store';
import { useColorMode } from '../theme';
import { roleLabel, type Role, type User } from '../types';
import { errorMessage } from '../utils/errors';

const DRAWER_WIDTH = 260;
type NavItem = { to: string; label: string; icon: ReactElement };

const OWNER_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: <DashboardIcon /> },
  { to: '/properties', label: 'Properties', icon: <ApartmentIcon /> },
  { to: '/units', label: 'Units', icon: <HomeWorkIcon /> },
  { to: '/tenants', label: 'Tenants', icon: <PeopleIcon /> },
  { to: '/agreements', label: 'Agreements', icon: <GavelIcon /> },
  { to: '/invoices', label: 'Invoices', icon: <ReceiptIcon /> },
  { to: '/payments', label: 'Payments', icon: <PaymentsIcon /> },
  { to: '/documents', label: 'Documents', icon: <DescriptionIcon /> },
  { to: '/reports', label: 'Reports', icon: <AssessmentIcon /> },
  { to: '/visitors', label: 'Visitors', icon: <BadgeIcon /> },
  { to: '/maintenance', label: 'Maintenance', icon: <BuildIcon /> },
  { to: '/accounting', label: 'Accounting', icon: <AccountBalanceWalletIcon /> },
  { to: '/notifications', label: 'Notifications', icon: <NotificationsIcon /> },
  { to: '/subscription', label: 'My subscription', icon: <CardMembershipIcon /> },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/users', label: 'User management', icon: <SupervisedUserCircleIcon /> },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: <CardMembershipIcon /> },
];

const TENANT_NAV: NavItem[] = [
  { to: '/portal/dashboard', label: 'My home', icon: <DashboardIcon /> },
  { to: '/portal/invoices', label: 'Rent & invoices', icon: <ReceiptIcon /> },
  { to: '/portal/payments', label: 'Payment history', icon: <PaymentsIcon /> },
  { to: '/portal/maintenance', label: 'Maintenance', icon: <BuildIcon /> },
  { to: '/portal/visitors', label: 'Visitors', icon: <BadgeIcon /> },
];

function navigation(role?: Role): NavItem[] {
  if (role === 'ADMIN') return ADMIN_NAV;
  if (role === 'TENANT') return TENANT_NAV;
  return OWNER_NAV;
}

export default function Layout() {
  const token = useSelector((state: RootState) => state.auth.token);
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { mode, toggle } = useColorMode();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const profile = useQuery({
    queryKey: ['profile', token],
    queryFn: () => get<User>('/auth/profile'),
    enabled: Boolean(token),
  });

  useEffect(() => {
    if (profile.data) dispatch(setUser(profile.data));
  }, [profile.data, dispatch]);

  if (!token) return <Navigate to="/login" replace />;

  const logout = async () => {
    try {
      await post('/auth/logout');
    } finally {
      dispatch(clearSession());
      navigate('/login', { replace: true });
    }
  };

  const initials = (user?.fullName || user?.email || 'PF')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const nav = navigation(user?.role);
  const drawer = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ px: 2.5, py: 2.25, display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2.25,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
          }}
        >
          <ApartmentIcon fontSize="small" />
        </Box>
        <Box>
          <Typography fontWeight={800} lineHeight={1.1}>
            PropertyFlow
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Rental operations
          </Typography>
        </Box>
      </Box>
      <Divider />
      <List component="nav" aria-label="Main navigation" sx={{ px: 1.25, py: 2, flexGrow: 1 }}>
        {nav.map((item) => (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            onClick={() => setOpen(false)}
            sx={{
              mb: 0.5,
              borderRadius: 2,
              color: 'text.secondary',
              minHeight: 44,
              '&.active': {
                color: 'primary.main',
                bgcolor: (t) => alpha(t.palette.primary.main, 0.1),
              },
            }}
          >
            <ListItemIcon sx={{ color: 'inherit', minWidth: 38 }}>{item.icon}</ListItemIcon>
            <ListItemText
              primary={item.label}
              primaryTypographyProps={{ fontSize: 14, fontWeight: 600 }}
            />
          </ListItemButton>
        ))}
      </List>
      <Divider />
      <Box sx={{ p: 2 }}>
        <Stack direction="row" alignItems="center" spacing={1.25}>
          <Avatar sx={{ width: 38, height: 38, bgcolor: 'primary.main', fontSize: 14 }}>
            {initials}
          </Avatar>
          <Box minWidth={0}>
            <Typography variant="body2" fontWeight={700} noWrap>
              {user?.fullName || user?.email || 'Loading…'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {roleLabel(user?.role)}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        color="transparent"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          backdropFilter: 'blur(12px)',
          bgcolor: (t) => alpha(t.palette.background.paper, 0.86),
          borderBottom: 1,
          borderColor: 'divider',
          left: desktop ? DRAWER_WIDTH : 0,
          width: desktop ? `calc(100% - ${DRAWER_WIDTH}px)` : '100%',
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 64, md: 72 } }}>
          {!desktop && (
            <IconButton
              aria-label="Open navigation"
              edge="start"
              onClick={() => setOpen(true)}
              sx={{ mr: 1 }}
            >
              <MenuIcon />
            </IconButton>
          )}
          <Box sx={{ flexGrow: 1 }} />
          {user && (
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={roleLabel(user.role)}
              sx={{ mr: 1.25, display: { xs: 'none', sm: 'flex' } }}
            />
          )}
          <Tooltip title={mode === 'dark' ? 'Use light mode' : 'Use dark mode'}>
            <IconButton aria-label="Toggle color theme" onClick={toggle}>
              {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Sign out">
            <IconButton aria-label="Sign out" onClick={() => void logout()} sx={{ ml: 0.5 }}>
              <LogoutIcon />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        open={desktop || open}
        onClose={() => setOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: desktop ? DRAWER_WIDTH : 0,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            borderRight: 1,
            borderColor: 'divider',
          },
        }}
      >
        {drawer}
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, px: { xs: 2, sm: 3, lg: 4 }, pb: 5 }}>
        <Toolbar sx={{ minHeight: { xs: 64, md: 72 } }} />
        <Box sx={{ maxWidth: 1480, mx: 'auto', pt: { xs: 2.5, md: 4 } }}>
          {profile.isLoading && !user ? (
            <Stack alignItems="center" py={12}>
              <CircularProgress aria-label="Loading profile" />
            </Stack>
          ) : profile.error ? (
            <Alert severity="error">{errorMessage(profile.error)}</Alert>
          ) : (
            <Outlet />
          )}
        </Box>
      </Box>
    </Box>
  );
}
