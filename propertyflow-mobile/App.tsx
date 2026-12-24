import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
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
import { ApiError, getProfile, login, logout, setAccessToken } from './src/api/client';
import { clearSession, setSession } from './src/store/authSlice';
import { store, type AppDispatch, type RootState } from './src/store/store';
import { colors } from './src/theme';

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
  | 'tenantRequests';

const ownerNavigation: { route: Route; label: string }[] = [
  { route: 'dashboard', label: 'Home' },
  { route: 'properties', label: 'Properties' },
  { route: 'tenants', label: 'Tenants' },
  { route: 'collect', label: 'Collect' },
  { route: 'payments', label: 'Payments' },
  { route: 'maintenance', label: 'Repairs' },
  { route: 'visitors', label: 'Visitors' },
  { route: 'accounting', label: 'Accounts' },
  { route: 'reports', label: 'Reports' },
];

const tenantNavigation: { route: Route; label: string }[] = [
  { route: 'tenantHome', label: 'Home' },
  { route: 'tenantPayments', label: 'Payments' },
  { route: 'tenantRequests', label: 'Requests' },
];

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
        if (active) dispatch(setSession({ accessToken: token, user: profile }));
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
      setRoute(session.user.role === 'TENANT' ? 'tenantHome' : 'dashboard');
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
        <Text style={styles.muted}>Restoring your secure sessionâ€¦</Text>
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

  const isTenant = user.role === 'TENANT';
  const navigation = isTenant ? tenantNavigation : ownerNavigation;
  // A restored tenant session may start on an owner route; fall back to its first tab.
  const activeRoute = navigation.some((item) => item.route === route) ? route : navigation[0].route;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryDark} />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>PropertyFlow</Text>
          <Text style={styles.greeting}>Welcome, {user.email}</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          disabled={busy}
          onPress={() => void handleLogout()}
          style={styles.signOut}
        >
          <Text style={styles.signOutText}>{busy ? 'â€¦' : 'Sign out'}</Text>
        </TouchableOpacity>
      </View>
      {authError ? <Text style={styles.authError}>{authError}</Text> : null}
      <View style={styles.content}>
        {isTenant ? (
          <>
            {activeRoute === 'tenantHome' ? <TenantHomeScreen /> : null}
            {activeRoute === 'tenantPayments' ? <TenantPaymentsScreen /> : null}
            {activeRoute === 'tenantRequests' ? <TenantRequestsScreen /> : null}
          </>
        ) : null}
        {!isTenant && activeRoute === 'maintenance' ? <MaintenanceScreen /> : null}
        {!isTenant && activeRoute === 'visitors' ? <VisitorsScreen /> : null}
        {!isTenant && activeRoute === 'accounting' ? <AccountingScreen /> : null}
        {activeRoute === 'dashboard' ? <DashboardScreen /> : null}
        {activeRoute === 'properties' ? <ResourceScreen kind="properties" /> : null}
        {activeRoute === 'tenants' ? <ResourceScreen kind="tenants" /> : null}
        {activeRoute === 'collect' ? <RentCollectionScreen /> : null}
        {activeRoute === 'payments' ? <PaymentsScreen /> : null}
        {activeRoute === 'reports' ? <ReportsScreen /> : null}
      </View>
      <View style={styles.navigation}>
        {navigation.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            accessibilityState={{ selected: activeRoute === item.route }}
            onPress={() => setRoute(item.route)}
            style={styles.navItem}
          >
            <Text style={[styles.navLabel, activeRoute === item.route && styles.navSelected]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: 12,
  },
  muted: { color: colors.muted, fontSize: 14 },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: colors.primaryDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { color: colors.white, fontSize: 19, fontWeight: '700' },
  greeting: { marginTop: 3, color: '#D5E4F6', fontSize: 12 },
  signOut: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#ffffff22' },
  signOutText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  content: { flex: 1 },
  authError: { paddingHorizontal: 16, paddingVertical: 9, color: colors.danger },
  navigation: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 7,
    paddingHorizontal: 3,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40 },
  navLabel: { fontSize: 10, color: colors.muted, fontWeight: '600' },
  navSelected: { color: colors.primary },
});
