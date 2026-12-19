import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  HardHat,
  LogIn,
  ShieldCheck,
  Tractor,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { AuthLayout } from '@/layouts/AuthLayout';
import type { PublicRegistrableRole } from '@/types';
import { cn } from '@/utils/cn';

const PUBLIC_ROLE_OPTIONS: Array<{
  role: PublicRegistrableRole;
  title: string;
  description: string;
  icon: typeof UserIcon;
}> = [
  {
    role: 'FARMER',
    title: 'Farmer',
    description: 'Browse equipment, submit bookings, verify completed field work, and view invoices.',
    icon: UserIcon,
  },
  {
    role: 'OWNER',
    title: 'Owner',
    description: 'Manage your rental fleet, operators, booking approvals, shortages, and billing.',
    icon: Tractor,
  },
  {
    role: 'OPERATOR',
    title: 'Operator',
    description: 'Execute assigned field jobs, submit completion logs, and report breakdowns.',
    icon: HardHat,
  },
];

/**
 * Entry role-selection screen.
 * SECURITY: Selecting a role ONLY sets the registration/login context.
 * It NEVER authenticates the user, creates a session, or opens a dashboard.
 */
export function RoleSelectionPage() {
  const [selectedRole, setSelectedRole] = useState<PublicRegistrableRole | null>(null);

  const selectedOption = PUBLIC_ROLE_OPTIONS.find((item) => item.role === selectedRole);

  return (
    <AuthLayout
      title="Welcome to AgriRent"
      subtitle="Select your role to continue to Registration or Login."
      footer={
        <p className="text-xs text-slate-500">
          Platform Administrators sign in with verified credentials on the{' '}
          <Link to="/login" className="font-semibold text-agri-700 hover:text-agri-800">
            Login page
          </Link>
          . Public Admin self-registration is unavailable.
        </p>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2.5" role="radiogroup" aria-label="Select your role">
          {PUBLIC_ROLE_OPTIONS.map(({ role, title, description, icon: Icon }) => {
            const isSelected = selectedRole === role;
            return (
              <button
                key={role}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedRole(role)}
                className={cn(
                  'flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors',
                  isSelected
                    ? 'border-agri-700 bg-agri-50 ring-1 ring-agri-700'
                    : 'border-slate-200 bg-white hover:border-agri-300 hover:bg-slate-50'
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                    isSelected
                      ? 'bg-agri-700 text-white'
                      : 'bg-agri-50 text-agri-700'
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">{title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
          <p>
            Selecting a role only sets your registration or login context. Access to any
            dashboard requires verified credentials authenticated by the backend.
          </p>
        </div>

        {selectedOption ? (
          <div className="space-y-2.5 border-t border-slate-200 pt-4">
            <p className="text-center text-xs font-medium text-slate-600">
              Continue as <strong className="text-slate-900">{selectedOption.title}</strong>
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                to={`/register?role=${selectedOption.role}`}
                className="btn-secondary w-full justify-between py-2.5 text-xs"
              >
                <span className="inline-flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4 text-agri-700" aria-hidden="true" />
                  New user? Register
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </Link>
              <Link
                to={`/login?role=${selectedOption.role}`}
                className="btn-primary w-full justify-between py-2.5 text-xs"
              >
                <span className="inline-flex items-center gap-1.5">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Already registered? Login
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <p className="border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            Choose Farmer, Owner, or Operator above to proceed.
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
