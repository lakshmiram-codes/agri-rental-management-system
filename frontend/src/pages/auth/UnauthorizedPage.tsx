import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ROLE_HOME_ROUTE, ROLE_LABEL } from '@/routes/roleConfig';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { UserRole } from '@/types';

export function UnauthorizedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as {
    attemptedPath?: string;
    requiredRoles?: UserRole[];
  } | null;

  const homeRoute = user ? ROLE_HOME_ROUTE[user.role] : '/login';

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section className="card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-600">
          You do not have permission to view this page with your current role.
        </p>

        {user && (
          <div className="mt-4 flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <span>
              Signed in as <strong className="text-slate-900">{user.fullName}</strong>
            </span>
            <StatusBadge status={user.role} label={ROLE_LABEL[user.role]} />
            {state?.attemptedPath && (
              <span className="mt-1 text-[11px] text-slate-500">
                Attempted path: <code>{state.attemptedPath}</code>
              </span>
            )}
          </div>
        )}

        <p className="mt-4 text-[11px] text-slate-500">
          Note: Frontend route guards provide navigation separation only. Real authorization
          must be enforced by Spring Security on the backend.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to={homeRoute} className="btn-primary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to my dashboard
          </Link>
          {user && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
              className="btn-secondary"
            >
              Sign out
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
