import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, LogOut, Menu, User as UserIcon } from 'lucide-react';
import type { Notification, User } from '@/types';
import { getInitials } from '@/utils/format';
import { StatusBadge } from '@/components/common/StatusBadge';
import { NotificationPanel } from './NotificationPanel';

export interface NavbarProps {
  user: User;
  pageTitle?: string;
  isPreviewMode?: boolean;
  notificationsUnavailable?: boolean;
  notifications: ReadonlyArray<Notification>;
  onOpenMobileMenu: () => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onSelectNotification?: (notification: Notification) => void;
  onNavigateProfile?: () => void;
  onLogout: () => void;
}

export function Navbar({
  user,
  pageTitle,
  isPreviewMode = false,
  notificationsUnavailable = false,
  notifications,
  onOpenMobileMenu,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onSelectNotification,
  onNavigateProfile,
  onLogout,
}: NavbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        {pageTitle && (
          <h2 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
            {pageTitle}
          </h2>
        )}
        {isPreviewMode && (
          <span className="hidden rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20 sm:inline-flex">
            Sample Data
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications dropdown */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
            className="relative rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-agri-700 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 z-40">
              <NotificationPanel
                notifications={notifications}
                unavailable={notificationsUnavailable}
                onMarkAsRead={onMarkNotificationRead}
                onMarkAllAsRead={onMarkAllNotificationsRead}
                onSelectNotification={onSelectNotification}
                onClose={() => setNotifOpen(false)}
              />
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={profileOpen}
            className="flex items-center gap-2.5 rounded-lg border border-transparent p-1.5 pr-2 transition-colors hover:border-slate-200 hover:bg-slate-50"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-agri-700 text-xs font-semibold text-white">
              {getInitials(user.fullName)}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[140px] truncate text-sm font-medium leading-tight text-slate-900">
                {user.fullName}
              </p>
              <p className="text-[11px] leading-tight text-slate-500">
                {user.role.charAt(0) + user.role.slice(1).toLowerCase()}
              </p>
            </div>
            <ChevronDown
              className="hidden h-4 w-4 text-slate-400 sm:block"
              aria-hidden="true"
            />
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 z-40 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            >
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user.fullName}
                </p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
                <div className="mt-2">
                  <StatusBadge status={user.role} />
                </div>
              </div>
              <div className="p-1.5">
                {onNavigateProfile && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigateProfile();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <UserIcon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    Profile & Account
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

