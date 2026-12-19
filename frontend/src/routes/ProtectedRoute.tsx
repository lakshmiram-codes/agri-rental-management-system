import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types';

export interface ProtectedRouteProps {
  allowedRoles: ReadonlyArray<UserRole>;
}

/**
 * Type-safe role-based route guard (UX layer only).
 * Real authentication and authorization MUST be enforced by Spring Security on the backend.
 */
export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, token, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner fullPage label="Checking session..." />;
  }

  // Block unauthenticated access or stale unverified shortcut tokens
  if (!isAuthenticated || !user || !token || token.startsWith('preview-session-')) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to="/unauthorized"
        state={{
          attemptedPath: location.pathname,
          requiredRoles: allowedRoles,
        }}
        replace
      />
    );
  }

  return <Outlet />;
}
