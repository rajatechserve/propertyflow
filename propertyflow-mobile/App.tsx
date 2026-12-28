import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { LoginScreen } from './src/screens/LoginScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { ResourceScreen } from './src/screens/ResourceScreen';
import { RentCollectionScreen } from './src/screens/RentCollectionScreen';
import { PaymentsScreen } from './src/screens/PaymentsScreen';
import { ReportsScreen } from './src/screens/ReportsScreen';
import { AccountingScreen } from './src/screens/AccountingScreen';
import { MaintenanceScreen, VisitorsScreen } from './src/screens/OperationsScreens';
import { TenantHomeScreen, TenantPaymentsScreen, TenantRequestsScreen } from './src/screens/TenantScreens';
import { AdminScreen } from './src/screens/AdminScreens';
import { ApiError, getProfile, login, logout, setAccessToken } from './src/api/client';
import { clearSession, setSession } from './src/store/authSlice';
import { store, type AppDispatch, type RootState } from './src/store/store';
import { colors } from './src/theme';
import type { UserRole } from './src/types';

type Route =
  | 'dashboard'
  | 'properties'
  | 'tenants'
  | 'collect'
  | 'payments'
  | 'reports'
  | 'maintenance'
  | 'visitors'
  | 'accounting'
  | 'tenantHome'
  | 'tenantPayments'
  | 'tenantRequests'
  | 'adminUsers'
  | 'adminOrganizations'
  | 'adminPlans'
  | 'adminSubscriptions';

type NavigationItem = { route: Route; label: string; icon: string; shortLabel?: string };

const adminNavigation: NavigationItem[] = [
  { route: 'adminUsers', label: 'Users', icon: '♙' },
  { route: 'adminOrganizations', label: 'Organizations', shortLabel: 'Orgs', icon: '▦' },
  { route: 'adminPlans', label: 'Subscription plans', shortLabel: 'Plans', icon: '◇' },
  { route: 'adminSubscriptions', label: 'Subscriptions', shortLabel: 'Billing', icon: '₹' },
];

const ownerNavigation: NavigationItem[] = [
  { route: 'dashboard', label: 'Overview', shortLabel: 'Home', icon: '⌂' },
  { route: 'properties', label: 'Properties', icon: '▦' },
  { route: 'tenants', label: 'Tenants', icon: '♙' },
  { route: 'collect', label: 'Collect rent', shortLabel: 'Collect', icon: '₹' },
  { route: 'payments', label: 'Payment history', shortLabel: 'Payments', icon: '↗' },
  { route: 'maintenance', label: 'Maintenance', shortLabel: 'Repairs', icon: '⚒' },
  { route: 'visitors', label: 'Visitors', icon: '◇' },
  { route: 'accounting', label: 'Accounting', shortLabel: 'Accounts', icon: '▥' },
  { route: 'reports', label: 'Reports', icon: '▤' },
];

const tenantNavigation: NavigationItem[] = [
  { route: 'tenantHome', label: 'My home', shortLabel: 'Home', icon: '⌂' },
  { route: 'tenantPayments', label: 'Payment history', shortLabel: 'Payments', icon: '₹' },
  { route: 'tenantRequests', label: 'Maintenance and visitors', shortLabel: 'Requests', icon: '◇' },
];

const navigationByRole: Record<UserRole, NavigationItem[]> = {
  ADMIN: adminNavigation,
  MANAGER: ownerNavigation,
  TENANT: tenantNavigation,
};

const firstRouteByRole: Record<UserRole, Route> = {
  ADMIN: 'adminUsers',
  MANAGER: 'dashboard',
  TENANT: 'tenantHome',
};

const roleLabel: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  MANAGER: 'Property owner',
  TENANT: 'Tenant',
};

function isUserRole(role: string): role is UserRole {
  return role === 'ADMIN' || role === 'MANAGER' || role === 'TENANT';
}

export default function App() {
  return (
    <Provider store={store}>
      <PropertyFlowApp />
    </Provider>
  );
}

function PropertyFlowApp() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<Route>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const token = await SecureStore.getItemAsync('propertyflow-token');
        if (!token || !active) return;
        setAccessToken(token);
        const profile = await getProfile();
        if (active) {
          dispatch(setSession({ accessToken: token, user: profile }));
          if (isUserRole(profile.role)) setRoute(firstRouteByRole[profile.role]);
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          setAccessToken(null);
          if (active) dispatch(clearSession());
          try {
            await SecureStore.deleteItemAsync('propertyflow-token');
          } catch (storageError) {
            if (active) {
              setAuthError(
                `Your server session expired, but its saved token could not be removed: ${
                  storageError instanceof Error ? storageError.message : 'secure storage error'
                }`,
              );
            }
          }
        } else if (active) {
          setAuthError('Could not verify your saved session. Check your connection and try again.');
        }
      } finally {
        if (active) setReady(true);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, [dispatch]);

  async function handleLogin(email: string, password: string) {
    setBusy(true);
    setAuthError('');
    try {
      const session = await login(email, password);
      setAccessToken(session.accessToken);
      try {
        await SecureStore.setItemAsync('propertyflow-token', session.accessToken);
      } catch (storageError) {
        let revokeMessage = '';
        try {
          await logout();
        } catch (revokeError) {
          revokeMessage = ` The server session could not be revoked: ${
            revokeError instanceof Error ? revokeError.message : 'request failed'
          }.`;
        } finally {
          setAccessToken(null);
        }
        throw new Error(
          `Secure storage failed, so sign-in was not completed: ${
            storageError instanceof Error ? storageError.message : 'storage error'
          }.${revokeMessage}`,
        );
      }
      dispatch(setSession(session));
      setRoute(firstRouteByRole[session.user.role]);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setAuthError('');
    try {
      await logout();
      await SecureStore.deleteItemAsync('propertyflow-token');
      setAccessToken(null);
      dispatch(clearSession());
      setDrawerOpen(false);
      setRoute('dashboard');
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Could not securely sign out. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <SafeAreaView style={styles.center}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Restoring your secure session…</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <LoginScreen onLogin={handleLogin} busy={busy} error={authError} />
      </SafeAreaView>
    );
  }

  if (!isUserRole(user.role)) {
    return (
      <SafeAreaView style={styles.center}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <Text style={styles.accessTitle}>Account type unavailable</Text>
        <Text style={styles.accessCopy}>This account does not have a mobile role assigned.</Text>
        <TouchableOpacity style={styles.accessButton} onPress={() => void handleLogout()}>
          <Text style={styles.accessButtonText}>Sign out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const navigation = navigationByRole[user.role];
  const activeRoute = navigation.some((item) => item.route === route)
    ? route
    : firstRouteByRole[user.role];
  const activeItem = navigation.find((item) => item.route === activeRoute) ?? navigation[0]!;
  const compactNavigation = navigation.length > 4 ? navigation.slice(0, 4) : navigation;

  function selectRoute(nextRoute: Route) {
    setRoute(nextRoute);
    setDrawerOpen(false);
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryDark} />
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open navigation"
          onPress={() => setDrawerOpen(true)}
          style={styles.headerButton}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.brand}>PropertyFlow</Text>
          <Text style={styles.headerSubtitle}>{roleLabel[user.role]} · {activeItem.label}</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          disabled={busy}
          onPress={() => void handleLogout()}
          style={styles.headerButton}
        >
          <Text style={styles.signOutText}>{busy ? '…' : '↪'}</Text>
        </TouchableOpacity>
      </View>
      {authError ? <Text style={styles.authError}>{authError}</Text> : null}
      <View style={styles.content}>{renderRoute(user.role, activeRoute)}</View>
      <View style={styles.navigation}>
        {compactNavigation.map((item) => (
          <NavButton
            key={item.route}
            item={item}
            selected={activeRoute === item.route}
            onPress={() => selectRoute(item.route)}
          />
        ))}
        {navigation.length > 4 ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="More navigation options"
            onPress={() => setDrawerOpen(true)}
            style={styles.navItem}
          >
            <View style={styles.navIconWrap}><Text style={styles.navIcon}>•••</Text></View>
            <Text style={styles.navLabel}>More</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <NavigationDrawer
        visible={drawerOpen}
        userEmail={user.email}
        role={roleLabel[user.role]}
        items={navigation}
        activeRoute={activeRoute}
        busy={busy}
        onClose={() => setDrawerOpen(false)}
        onSelect={selectRoute}
        onLogout={() => void handleLogout()}
      />
    </SafeAreaView>
  );
}

function NavButton({ item, selected, onPress }: {
  item: NavigationItem;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={item.label}
      onPress={onPress}
      style={styles.navItem}
    >
      <View style={[styles.navIconWrap, selected && styles.navIconWrapSelected]}>
        <Text style={[styles.navIcon, selected && styles.navIconSelected]}>{item.icon}</Text>
      </View>
      <Text numberOfLines={1} style={[styles.navLabel, selected && styles.navSelected]}>
        {item.shortLabel ?? item.label}
      </Text>
    </TouchableOpacity>
  );
}

function NavigationDrawer({
  visible,
  userEmail,
  role,
  items,
  activeRoute,
  busy,
  onClose,
  onSelect,
  onLogout,
}: {
  visible: boolean;
  userEmail: string;
  role: string;
  items: NavigationItem[];
  activeRoute: Route;
  busy: boolean;
  onClose: () => void;
  onSelect: (route: Route) => void;
  onLogout: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable accessibilityLabel="Close navigation" onPress={onClose} style={styles.scrim} />
        <SafeAreaView style={styles.drawer}>
          <View style={styles.drawerProfile}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{role.charAt(0)}</Text></View>
            <View style={styles.drawerProfileCopy}>
              <Text style={styles.drawerRole}>{role}</Text>
              <Text numberOfLines={1} style={styles.drawerEmail}>{userEmail}</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close navigation" onPress={onClose}>
              <Text style={styles.closeIcon}>×</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.drawerHeading}>Navigation</Text>
          <ScrollView style={styles.drawerScroll} contentContainerStyle={styles.drawerItems}>
            {items.map((item) => {
              const selected = item.route === activeRoute;
              return (
                <TouchableOpacity
                  key={item.route}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => onSelect(item.route)}
                  style={[styles.drawerItem, selected && styles.drawerItemSelected]}
                >
                  <View style={[styles.drawerIcon, selected && styles.drawerIconSelected]}>
                    <Text style={[styles.drawerIconText, selected && styles.drawerIconTextSelected]}>{item.icon}</Text>
                  </View>
                  <Text style={[styles.drawerLabel, selected && styles.drawerLabelSelected]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={busy}
            onPress={onLogout}
            style={styles.drawerLogout}
          >
            <Text style={styles.drawerLogoutIcon}>↪</Text>
            <Text style={styles.drawerLogoutText}>{busy ? 'Signing out…' : 'Sign out'}</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function renderRoute(role: UserRole, route: Route) {
  if (role === 'ADMIN') {
    if (route === 'adminUsers') return <AdminScreen resource="users" />;
    if (route === 'adminOrganizations') return <AdminScreen resource="organizations" />;
    if (route === 'adminPlans') return <AdminScreen resource="plans" />;
    if (route === 'adminSubscriptions') return <AdminScreen resource="subscriptions" />;
    return <AdminScreen resource="users" />;
  }
  if (role === 'TENANT') {
    if (route === 'tenantHome') return <TenantHomeScreen />;
    if (route === 'tenantPayments') return <TenantPaymentsScreen />;
    return <TenantRequestsScreen />;
  }
  if (route === 'properties') return <ResourceScreen kind="properties" />;
  if (route === 'tenants') return <ResourceScreen kind="tenants" />;
  if (route === 'collect') return <RentCollectionScreen />;
  if (route === 'payments') return <PaymentsScreen />;
  if (route === 'maintenance') return <MaintenanceScreen />;
  if (route === 'visitors') return <VisitorsScreen />;
  if (route === 'accounting') return <AccountingScreen />;
  if (route === 'reports') return <ReportsScreen />;
  return <DashboardScreen />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: 12,
    padding: 24,
  },
  muted: { color: colors.muted, fontSize: 14 },
  accessTitle: { color: colors.text, fontSize: 22, fontWeight: '800' },
  accessCopy: { color: colors.textSecondary, fontSize: 14, textAlign: 'center' },
  accessButton: { marginTop: 8, backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  accessButtonText: { color: colors.white, fontWeight: '700' },
  header: {
    minHeight: 66,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.primaryDark,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF14',
  },
  menuIcon: { color: colors.white, fontSize: 20, fontWeight: '700' },
  headerCopy: { flex: 1, minWidth: 0 },
  brand: { color: colors.white, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  headerSubtitle: { marginTop: 2, color: '#D7E5F6', fontSize: 11 },
  signOutText: { color: colors.white, fontSize: 22, fontWeight: '700' },
  content: { flex: 1 },
  authError: { paddingHorizontal: 16, paddingVertical: 9, color: colors.danger, backgroundColor: '#FEECEB' },
  navigation: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 7,
    paddingBottom: 6,
    paddingHorizontal: 4,
  },
  navItem: { flex: 1, minWidth: 56, alignItems: 'center', justifyContent: 'center', minHeight: 51, gap: 3 },
  navIconWrap: { width: 31, height: 27, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  navIconWrapSelected: { backgroundColor: colors.primarySoft },
  navIcon: { fontSize: 17, color: colors.muted, fontWeight: '700' },
  navIconSelected: { color: colors.primaryInk },
  navLabel: { maxWidth: 68, fontSize: 9.5, color: colors.muted, fontWeight: '600' },
  navSelected: { color: colors.primary, fontWeight: '800' },
  modalRoot: { flex: 1, flexDirection: 'row', backgroundColor: 'transparent' },
  scrim: { flex: 1, backgroundColor: '#0B122066' },
  drawer: { width: '82%', maxWidth: 350, backgroundColor: colors.white },
  drawerProfile: { padding: 18, flexDirection: 'row', alignItems: 'center', gap: 11, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  avatarText: { color: colors.primaryInk, fontSize: 18, fontWeight: '800' },
  drawerProfileCopy: { flex: 1, minWidth: 0, gap: 3 },
  drawerRole: { color: colors.text, fontSize: 15, fontWeight: '800' },
  drawerEmail: { color: colors.muted, fontSize: 11 },
  closeIcon: { padding: 6, color: colors.muted, fontSize: 24 },
  drawerHeading: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8, color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  drawerScroll: { flex: 1 },
  drawerItems: { paddingHorizontal: 10, paddingBottom: 10, gap: 3 },
  drawerItem: { minHeight: 52, paddingHorizontal: 10, borderRadius: 13, flexDirection: 'row', alignItems: 'center', gap: 11 },
  drawerItemSelected: { backgroundColor: colors.primarySoft },
  drawerIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  drawerIconSelected: { backgroundColor: colors.white },
  drawerIconText: { color: colors.textSecondary, fontSize: 16, fontWeight: '700' },
  drawerIconTextSelected: { color: colors.primaryInk },
  drawerLabel: { flex: 1, color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  drawerLabelSelected: { color: colors.primaryInk, fontWeight: '800' },
  drawerLogout: { marginTop: 'auto', marginHorizontal: 10, marginBottom: 12, minHeight: 48, paddingHorizontal: 13, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FDEEEE' },
  drawerLogoutIcon: { color: colors.danger, fontSize: 18 },
  drawerLogoutText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
});
