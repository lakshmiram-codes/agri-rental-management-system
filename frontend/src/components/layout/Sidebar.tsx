import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Sprout, X } from 'lucide-react';
import type { UserRole } from '@/types';
import { APP_NAME } from '@/utils/constants';
import { cn } from '@/utils/cn';

export interface SidebarNavItem {
  label: string;
  to: string;
  icon: ReactNode;
  badge?: string | number;
  end?: boolean;
}

const ROLE_BADGE_MAP: Record<UserRole, { label: string; className: string }> = {
  FARMER: {
    label: 'Farmer Portal',
    className: 'bg-agri-700/60 text-agri-100 ring-agri-500/40',
  },
  OPERATOR: {
    label: 'Operator Portal',
    className: 'bg-sky-900/50 text-sky-100 ring-sky-400/30',
  },
  OWNER: {
    label: 'Owner Portal',
    className: 'bg-amber-900/50 text-amber-100 ring-amber-400/30',
  },
  ADMIN: {
    label: 'Admin Console',
    className: 'bg-red-950/60 text-red-100 ring-red-400/30',
  },
};

export interface SidebarProps {
  role: UserRole;
  items: ReadonlyArray<SidebarNavItem>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  footer?: ReactNode;
}

export function Sidebar({
  role,
  items,
  mobileOpen,
  onCloseMobile,
  footer,
}: SidebarProps) {
  const roleBadge = ROLE_BADGE_MAP[role];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-agri-900 text-white">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-agri-800 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-agri-700 text-white shadow-sm">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold leading-tight tracking-tight text-white">
              {APP_NAME}
            </p>
            <p className="text-[11px] text-agri-200/80">Equipment Rental</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-agri-200 hover:bg-agri-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Role indicator */}
      <div className="px-4 pt-4 pb-2">
        <span
          className={cn(
            'inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-inset',
            roleBadge.className
          )}
        >
          {roleBadge.label}
        </span>
      </div>

      {/* Navigation links */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-agri-700 text-white shadow-sm'
                  : 'text-agri-100/85 hover:bg-agri-800/80 hover:text-white'
              )
            }
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="shrink-0 opacity-90">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge !== undefined && (
              <span className="rounded-full bg-agri-600/80 px-2 py-0.5 text-[11px] font-semibold text-white">
                {item.badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Optional footer slot */}
      {footer && (
        <div className="shrink-0 border-t border-agri-800 p-4">{footer}</div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}

