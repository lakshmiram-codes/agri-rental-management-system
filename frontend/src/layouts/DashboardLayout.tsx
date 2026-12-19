import { useState, type ReactNode } from 'react';
import type { Notification, User } from '@/types';
import { Sidebar, type SidebarNavItem } from '@/components/layout/Sidebar';
import { Navbar } from '@/components/layout/Navbar';

export interface DashboardLayoutProps {
  user: User;
  navItems: ReadonlyArray<SidebarNavItem>;
  pageTitle?: string;
  isPreviewMode?: boolean;
  notificationsUnavailable?: boolean;
  notifications: ReadonlyArray<Notification>;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onSelectNotification?: (notification: Notification) => void;
  onNavigateProfile?: () => void;
  onLogout: () => void;
  sidebarFooter?: ReactNode;
  children: ReactNode;
}

export function DashboardLayout({
  user,
  navItems,
  pageTitle,
  isPreviewMode = false,
  notificationsUnavailable = false,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onSelectNotification,
  onNavigateProfile,
  onLogout,
  sidebarFooter,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        role={user.role}
        items={navItems}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        footer={sidebarFooter}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          user={user}
          pageTitle={pageTitle}
          isPreviewMode={isPreviewMode}
          notificationsUnavailable={notificationsUnavailable}
          notifications={notifications}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onMarkNotificationRead={onMarkNotificationRead}
          onMarkAllNotificationsRead={onMarkAllNotificationsRead}
          onSelectNotification={onSelectNotification}
          onNavigateProfile={onNavigateProfile}
          onLogout={onLogout}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

