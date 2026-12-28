import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { RoleHome, RoleRoute } from './components/RoleRoute';
import AcceptInvitePage from './pages/AcceptInvitePage';
import AccountingPage from './pages/AccountingPage';
import AdminSubscriptionsPage from './pages/AdminSubscriptionsPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AgreementsPage from './pages/AgreementsPage';
import DashboardPage from './pages/DashboardPage';
import DocumentsPage from './pages/DocumentsPage';
import InvoicesPage from './pages/InvoicesPage';
import LoginPage from './pages/LoginPage';
import MaintenancePage from './pages/MaintenancePage';
import NotificationsPage from './pages/NotificationsPage';
import PaymentsPage from './pages/PaymentsPage';
import PropertiesPage from './pages/PropertiesPage';
import ReportsPage from './pages/ReportsPage';
import SubscriptionPage from './pages/SubscriptionPage';
import TenantDashboardPage from './pages/TenantDashboardPage';
import TenantInvoicesPage from './pages/TenantInvoicesPage';
import TenantPaymentsPage from './pages/TenantPaymentsPage';
import TenantRequestsPage from './pages/TenantRequestsPage';
import TenantsPage from './pages/TenantsPage';
import UnitsPage from './pages/UnitsPage';
import VisitorsPage from './pages/VisitorsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />
      <Route element={<Layout />}>
        <Route element={<RoleRoute allowed={['MANAGER']} />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/properties" element={<PropertiesPage />} />
          <Route path="/units" element={<UnitsPage />} />
          <Route path="/tenants" element={<TenantsPage />} />
          <Route path="/agreements" element={<AgreementsPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/visitors" element={<VisitorsPage />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/accounting" element={<AccountingPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/subscription" element={<SubscriptionPage />} />
        </Route>
        <Route element={<RoleRoute allowed={['ADMIN']} />}>
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/subscriptions" element={<AdminSubscriptionsPage />} />
        </Route>
        <Route element={<RoleRoute allowed={['TENANT']} />}>
          <Route path="/portal/dashboard" element={<TenantDashboardPage />} />
          <Route path="/portal/invoices" element={<TenantInvoicesPage />} />
          <Route path="/portal/payments" element={<TenantPaymentsPage />} />
          <Route path="/portal/maintenance" element={<TenantRequestsPage type="maintenance" />} />
          <Route path="/portal/visitors" element={<TenantRequestsPage type="visitors" />} />
        </Route>
        <Route path="/" element={<RoleHome />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
