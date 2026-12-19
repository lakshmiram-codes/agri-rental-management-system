import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import {
  LoginPage,
  NotFoundPage,
  RegisterPage,
  RoleSelectionPage,
  UnauthorizedPage,
} from '@/pages/auth';
import {
  AdminOverviewPage,
  AuditLogsPage,
  OwnerApprovalPage,
  PlatformMonitoringPage,
  PlatformSettingsPage,
  UserManagementPage,
} from '@/pages/admin';
import {
  BookingDetailPage,
  BookingFormPage,
  EquipmentMarketplacePage,
  FarmerBookingsPage,
  FarmerOverviewPage,
  FarmerPaymentsPage,
  FarmerProfilePage,
  GroupBookingsPage,
  WorkVerificationPage,
} from '@/pages/farmer';
import {
  AssignedJobsPage,
  BreakdownReportPage,
  JobExecutionPage,
  MaintenanceTasksPage,
  OperatorOverviewPage,
} from '@/pages/operator';
import {
  BookingConflictsPage,
  BookingManagementPage,
  BreakdownMaintenancePage,
  EquipmentManagementPage,
  LocationManagementPage,
  MachineShortagePage,
  OperatorManagementPage,
  OwnerAnalyticsPage,
  OwnerBillingPage,
  OwnerOverviewPage,
} from '@/pages/owner';
import type { Notification, UserRole } from '@/types';
import { ProtectedRoute } from './ProtectedRoute';
import {
  ROLE_HOME_ROUTE,
  ROLE_LABEL,
  ROLE_NAV_ITEMS,
  ROLE_PROFILE_ROUTE,
} from './roleConfig';

function RoleDashboardShell({ role }: { role: UserRole }) {
  const { user, logout } = useAuth();
  const { notifications, markNotificationRead, markAllNotificationsRead, isPreviewMode } =
    useAppData();
  const navigate = useNavigate();

  if (!user) return null;

  const roleNotifications = notifications.filter((item) => item.recipientRole === role);
  const profileRoute = ROLE_PROFILE_ROUTE[role];

  const handleSelectNotification = (notification: Notification) => {
    if (notification.linkTo) {
      navigate(notification.linkTo);
    }
  };

  return (
    <DashboardLayout
      user={user}
      navItems={ROLE_NAV_ITEMS[role]}
      pageTitle={`${ROLE_LABEL[role]} Dashboard`}
      isPreviewMode={isPreviewMode}
      notificationsUnavailable={!isPreviewMode}
      notifications={roleNotifications}
      onMarkNotificationRead={markNotificationRead}
      onMarkAllNotificationsRead={() => markAllNotificationsRead(role)}
      onSelectNotification={handleSelectNotification}
      onNavigateProfile={profileRoute ? () => navigate(profileRoute) : undefined}
      onLogout={async () => {
        await logout();
        navigate('/login', { replace: true });
      }}
    >
      <Outlet />
    </DashboardLayout>
  );
}

function RootEntry() {
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated && user) {
    return <Navigate to={ROLE_HOME_ROUTE[user.role]} replace />;
  }
  return <RoleSelectionPage />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Root & Public Auth Routes (Role selection never authenticates; no Admin self-registration) */}
        <Route path="/" element={<RootEntry />} />
        <Route path="/select-role" element={<RoleSelectionPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Farmer Protected Routes */}
        <Route element={<ProtectedRoute allowedRoles={['FARMER']} />}>
          <Route path="/farmer" element={<RoleDashboardShell role="FARMER" />}>
            <Route index element={<FarmerOverviewPage />} />
            <Route path="dashboard" element={<Navigate to="/farmer" replace />} />
            <Route path="equipment" element={<EquipmentMarketplacePage />} />
            <Route path="book" element={<BookingFormPage />} />
            <Route path="groups" element={<GroupBookingsPage />} />
            <Route path="bookings" element={<FarmerBookingsPage />} />
            <Route path="bookings/:bookingId" element={<BookingDetailPage />} />
            <Route path="verification" element={<WorkVerificationPage />} />
            <Route path="payments" element={<FarmerPaymentsPage />} />
            <Route path="profile" element={<FarmerProfilePage />} />
          </Route>
        </Route>

        {/* Operator Protected Routes */}
        <Route element={<ProtectedRoute allowedRoles={['OPERATOR']} />}>
          <Route path="/operator" element={<RoleDashboardShell role="OPERATOR" />}>
            <Route index element={<OperatorOverviewPage />} />
            <Route path="dashboard" element={<Navigate to="/operator" replace />} />
            <Route path="jobs" element={<AssignedJobsPage />} />
            <Route path="execution" element={<JobExecutionPage />} />
            <Route path="breakdowns" element={<BreakdownReportPage />} />
            <Route path="maintenance" element={<MaintenanceTasksPage />} />
          </Route>
        </Route>

        {/* Owner Protected Routes */}
        <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
          <Route path="/owner" element={<RoleDashboardShell role="OWNER" />}>
            <Route index element={<OwnerOverviewPage />} />
            <Route path="dashboard" element={<Navigate to="/owner" replace />} />
            <Route path="equipment" element={<EquipmentManagementPage />} />
            <Route path="operators" element={<OperatorManagementPage />} />
            <Route path="bookings" element={<BookingManagementPage />} />
            <Route path="shortages" element={<MachineShortagePage />} />
            <Route path="conflicts" element={<BookingConflictsPage />} />
            <Route path="locations" element={<LocationManagementPage />} />
            <Route path="maintenance" element={<BreakdownMaintenancePage />} />
            <Route path="billing" element={<OwnerBillingPage />} />
            <Route path="analytics" element={<OwnerAnalyticsPage />} />
          </Route>
        </Route>

        {/* Admin Protected Routes */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<RoleDashboardShell role="ADMIN" />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="dashboard" element={<Navigate to="/admin" replace />} />
            <Route path="users" element={<UserManagementPage />} />
            <Route path="approvals" element={<OwnerApprovalPage />} />
            <Route path="monitoring" element={<PlatformMonitoringPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
            <Route path="settings" element={<PlatformSettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
