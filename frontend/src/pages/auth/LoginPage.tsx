import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
} from 'lucide-react';
import { AuthLayout } from '@/layouts/AuthLayout';
import { FormInput } from '@/components/forms/FormInput';
import { Modal } from '@/components/common/Modal';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToastContext } from '@/context/ToastContext';
import { ROLE_HOME_ROUTE, ROLE_LABEL } from '@/routes/roleConfig';
import type { ApiError, PublicRegistrableRole, UserRole } from '@/types';
import { isValidEmailOrPhone, type ValidationErrors } from '@/utils/validation';

function parseRoleContext(raw: string | null): PublicRegistrableRole | null {
  if (raw === 'FARMER' || raw === 'OWNER' || raw === 'OPERATOR') {
    return raw;
  }
  return null;
}

interface LoginLocationState {
  from?: { pathname?: string };
  registered?: boolean;
  pendingApproval?: boolean;
  registeredRole?: PublicRegistrableRole;
  registrationMessage?: string;
}

export function LoginPage() {
  const { login, requestPasswordReset, isLoading, isMockMode } = useAuth();
  const { toast } = useToastContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Role query parameter is strictly display/navigation context — NEVER trusted for authorization.
  const roleContext = parseRoleContext(searchParams.get('role'));
  const locationState = location.state as LoginLocationState | null;
  const showRegisteredNotice =
    Boolean(locationState?.registered) || searchParams.get('registered') === 'true';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<ValidationErrors<'identifier' | 'password'>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetUnavailable, setResetUnavailable] = useState(false);

  const redirectForVerifiedRole = (verifiedRole: UserRole) => {
    const requested = locationState?.from?.pathname;
    const verifiedHome = ROLE_HOME_ROUTE[verifiedRole];
    if (requested && requested.startsWith(verifiedHome)) {
      navigate(requested, { replace: true });
      return;
    }
    navigate(verifiedHome, { replace: true });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: ValidationErrors<'identifier' | 'password'> = {};
    if (!identifier.trim()) {
      nextErrors.identifier = 'Enter your email address or phone number.';
    } else if (!isValidEmailOrPhone(identifier)) {
      nextErrors.identifier = 'Enter a valid email address or 10–13 digit phone number.';
    }
    if (!password.trim()) {
      nextErrors.password = 'Enter your password.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      // Authenticates strictly via backend API; never creates a session from a selected role.
      const verifiedUser = await login({ identifier, password, rememberMe });
      toast.success(`Signed in as ${verifiedUser.fullName}`);

      if (roleContext && roleContext !== verifiedUser.role) {
        toast.info(
          'Redirected to verified role',
          `Your account is authorized as ${ROLE_LABEL[verifiedUser.role]}.`
        );
      }

      redirectForVerifiedRole(verifiedUser.role);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.errors) {
        setErrors((prev) => ({
          ...prev,
          ...(apiErr.errors as ValidationErrors<'identifier' | 'password'>),
        }));
      }
      if (apiErr.statusCode === 401 && roleContext === 'OWNER') {
        setFormError(
          `${apiErr.message || 'Invalid credentials.'} If you recently registered as an Owner, your account remains locked until an Admin approves your business.`
        );
      } else {
        setFormError(apiErr.message || 'Invalid credentials or backend unavailable.');
      }
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResetError(null);
    setResetMessage(null);
    setResetUnavailable(false);
    if (!isValidEmailOrPhone(resetIdentifier)) {
      setResetError('Enter a valid email address or phone number.');
      return;
    }
    try {
      const msg = await requestPasswordReset(resetIdentifier);
      setResetMessage(msg);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.statusCode === 501) {
        setResetUnavailable(true);
        setResetMessage(
          apiErr.message ||
            'Password reset is unavailable because no email/SMS delivery provider is configured.'
        );
      } else {
        setResetError(apiErr.message || 'Unable to process reset request.');
      }
    }
  };

  return (
    <AuthLayout
      title="Sign in to AgriRent"
      subtitle={
        roleContext
          ? `Sign in with your verified ${ROLE_LABEL[roleContext]} account credentials.`
          : 'Enter your registered credentials to access your authorized dashboard.'
      }
      footer={
        <div className="space-y-2">
          <p>
            New to AgriRent?{' '}
            <Link
              to={roleContext ? `/register?role=${roleContext}` : '/register'}
              className="font-semibold text-agri-700 hover:text-agri-800"
            >
              Register an account
            </Link>
          </p>
          <p>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-agri-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to role selection
            </Link>
          </p>
        </div>
      }
    >
      {roleContext && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <span className="text-slate-600">
            Login context: <strong className="text-slate-900">{ROLE_LABEL[roleContext]}</strong>
          </span>
          <StatusBadge status={roleContext} label={ROLE_LABEL[roleContext]} showDot={false} />
        </div>
      )}

      {showRegisteredNotice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">
              {locationState?.pendingApproval
                ? 'Registration submitted — pending approval'
                : 'Registration submitted'}
            </p>
            <p>
              {locationState?.registrationMessage ??
                'Please sign in with your registered credentials once your account is active and backend authentication is connected.'}
            </p>
          </div>
        </div>
      )}

      {isMockMode && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Backend authentication not connected</p>
            <p>
              Direct role-to-dashboard access has been disabled for security. Sign-in stays
              unauthenticated until your Spring Boot API is connected (
              <code>VITE_USE_MOCK_DATA=false</code>) with <code>POST /api/auth/login</code>{' '}
              returning <code>{'{ success, message, data: { user, token, expiresAt } }'}</code>.
            </p>
          </div>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormInput
          label="Email or Phone"
          type="text"
          name="identifier"
          autoComplete="username"
          placeholder="you@example.com or +91..."
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={errors.identifier}
          required
        />

        <FormInput
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          required
          rightAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="rounded p-1 hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
        />

        <div className="flex items-center justify-between gap-2 text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-agri-700 focus:ring-agri-600"
            />
            <span>Remember me</span>
          </label>
          <button
            type="button"
            onClick={() => {
              setResetMessage(null);
              setResetError(null);
              setResetUnavailable(false);
              setResetIdentifier(identifier);
              setForgotOpen(true);
            }}
            className="text-xs font-medium text-agri-700 hover:text-agri-800"
          >
            Forgot password?
          </button>
        </div>

        <button type="submit" disabled={isLoading} className="btn-primary w-full py-2.5">
          {isLoading ? 'Verifying credentials...' : 'Sign in'}
        </button>
      </form>

      <p className="mt-5 text-center text-[11px] text-slate-500">
        Your dashboard is determined strictly by the verified role returned from the backend —
        never by the URL or selected login context.
      </p>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset password"
        description="Enter your registered email or phone number to receive reset instructions."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setForgotOpen(false)} className="btn-secondary">
              Close
            </button>
            <button type="submit" form="forgot-password-form" className="btn-primary">
              Send request
            </button>
          </>
        }
      >
        <form id="forgot-password-form" onSubmit={handleResetPassword} className="space-y-3" noValidate>
          <FormInput
            label="Email or Phone"
            value={resetIdentifier}
            onChange={(e) => setResetIdentifier(e.target.value)}
            placeholder="you@example.com or +91..."
            error={resetError ?? undefined}
            required
          />
          {resetMessage && (
            <div
              className={
                resetUnavailable
                  ? 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900'
                  : 'rounded-lg border border-agri-200 bg-agri-50 p-3 text-xs text-agri-800'
              }
            >
              {resetUnavailable && (
                <p className="mb-0.5 font-semibold">Password Reset Not Configured (HTTP 501)</p>
              )}
              <p>{resetMessage}</p>
            </div>
          )}
        </form>
      </Modal>
    </AuthLayout>
  );
}
