import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileCheck2,
  FileText,
  HardHat,
  LayoutDashboard,
  MapPin,
  Settings,
  ShieldAlert,
  Tractor,
  UserCheck,
  UserCog,
  Users,
  UsersRound,
  Wrench,
} from 'lucide-react';
import type { SidebarNavItem } from '@/components/layout/Sidebar';
import type { UserRole } from '@/types';

export const ROLE_HOME_ROUTE: Record<UserRole, string> = {
  FARMER: '/farmer',
  OPERATOR: '/operator',
  OWNER: '/owner',
  ADMIN: '/admin',
};

export const ROLE_PROFILE_ROUTE: Record<UserRole, string | undefined> = {
  FARMER: '/farmer/profile',
  OPERATOR: undefined,
  OWNER: undefined,
  ADMIN: '/admin/settings',
};

export const ROLE_LABEL: Record<UserRole, string> = {
  FARMER: 'Farmer',
  OPERATOR: 'Operator',
  OWNER: 'Owner',
  ADMIN: 'Admin',
};

export const ROLE_NAV_ITEMS: Record<UserRole, SidebarNavItem[]> = {
  FARMER: [
    { label: 'Overview', to: '/farmer', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Equipment Marketplace', to: '/farmer/equipment', icon: <Tractor className="h-4 w-4" /> },
    { label: 'Book Equipment', to: '/farmer/book', icon: <CalendarCheck className="h-4 w-4" /> },
    { label: 'Group Bookings', to: '/farmer/groups', icon: <UsersRound className="h-4 w-4" /> },
    { label: 'My Bookings', to: '/farmer/bookings', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Work Verification', to: '/farmer/verification', icon: <CheckCircle2 className="h-4 w-4" /> },
    { label: 'Payments & Credit', to: '/farmer/payments', icon: <CreditCard className="h-4 w-4" /> },
    { label: 'Profile & Fields', to: '/farmer/profile', icon: <UserCog className="h-4 w-4" /> },
  ],
  OPERATOR: [
    { label: 'Overview', to: '/operator', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Assigned Jobs', to: '/operator/jobs', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Job Execution', to: '/operator/execution', icon: <ClipboardCheck className="h-4 w-4" /> },
    { label: 'Report Breakdown', to: '/operator/breakdowns', icon: <AlertTriangle className="h-4 w-4" /> },
    { label: 'Maintenance Tasks', to: '/operator/maintenance', icon: <Wrench className="h-4 w-4" /> },
  ],
  OWNER: [
    { label: 'Overview', to: '/owner', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Equipment', to: '/owner/equipment', icon: <Tractor className="h-4 w-4" /> },
    { label: 'Operators', to: '/owner/operators', icon: <HardHat className="h-4 w-4" /> },
    { label: 'Bookings', to: '/owner/bookings', icon: <CalendarCheck className="h-4 w-4" /> },
    { label: 'Machine Shortages', to: '/owner/shortages', icon: <ShieldAlert className="h-4 w-4" /> },
    { label: 'Booking Conflicts', to: '/owner/conflicts', icon: <CalendarClock className="h-4 w-4" /> },
    { label: 'Locations', to: '/owner/locations', icon: <MapPin className="h-4 w-4" /> },
    { label: 'Breakdowns & Maint.', to: '/owner/maintenance', icon: <Wrench className="h-4 w-4" /> },
    { label: 'Billing & Payments', to: '/owner/billing', icon: <CreditCard className="h-4 w-4" /> },
    { label: 'Reports & Analytics', to: '/owner/analytics', icon: <BarChart3 className="h-4 w-4" /> },
  ],
  ADMIN: [
    { label: 'Overview', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'User Management', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
    { label: 'Owner Approvals', to: '/admin/approvals', icon: <UserCheck className="h-4 w-4" /> },
    { label: 'Platform Monitoring', to: '/admin/monitoring', icon: <Activity className="h-4 w-4" /> },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: <FileText className="h-4 w-4" /> },
    { label: 'Platform Settings', to: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
  ],
};

export const ROLE_META_ICON = {
  FileCheck2,
};
