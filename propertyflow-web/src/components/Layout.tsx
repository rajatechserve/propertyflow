import ApartmentIcon from '@mui/icons-material/Apartment';
import AssessmentIcon from '@mui/icons-material/Assessment';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import BuildIcon from '@mui/icons-material/Build';
import BadgeIcon from '@mui/icons-material/Badge';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DescriptionIcon from '@mui/icons-material/Description';
import GavelIcon from '@mui/icons-material/Gavel';
import HomeWorkIcon from '@mui/icons-material/HomeWork';
import LogoutIcon from '@mui/icons-material/Logout';
import PaymentsIcon from '@mui/icons-material/Payments';
import PeopleIcon from '@mui/icons-material/People';
import ReceiptIcon from '@mui/icons-material/Receipt';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsIcon from '@mui/icons-material/Notifications';
import {
  AppBar,
  Box,
  Button,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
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
import type { User } from '../types';

const DRAWER_WIDTH = 220;

const NAV: { to: string; label: string; icon: ReactElement }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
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
  { to: '/accounting', label: 'Accounting', icon: <AccountBalanceIcon /> },
  { to: '/notifications', label: 'Notifications', icon: <NotificationsIcon /> },
  { to: '/subscription', label: 'Subscription', icon: <CardMembershipIcon /> },
];

export default function Layout() {
  const token = useSelector((s: RootState) => s.auth.token);
  const user = useSelector((s: RootState) => s.auth.user);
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

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          {!desktop && (
            <IconButton color="inherit" aria-label="Open navigation" edge="start" onClick={() => setOpen(true)} sx={{ mr: 1 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            PropertyFlow
          </Typography>
          {desktop && (
            <Typography variant="body2" sx={{ mr: 2 }}>
              {user?.email}
            </Typography>
          )}
          <IconButton color="inherit" aria-label="Toggle dark theme" onClick={toggle} sx={{ mr: 1 }}>
            {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
          </IconButton>
          <Button color="inherit" startIcon={<LogoutIcon />} onClick={() => void logout()}>
            Sign out
          </Button>
        </Toolbar>
      </AppBar>
      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        open={desktop || open}
        onClose={() => setOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ width: desktop ? DRAWER_WIDTH : 0, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
      >
        <Toolbar />
        <List component="nav" aria-label="Main navigation">
          {NAV.map((item) => (
            <ListItemButton
              key={item.to}
              component={NavLink}
              to={item.to}
              onClick={() => setOpen(false)}
              sx={{ '&.active': { bgcolor: 'action.selected' } }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, p: 3, minWidth: 0 }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
}
