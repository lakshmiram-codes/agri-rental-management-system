import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService, isMockModeEnabled } from '@/services';
import type {
  ApiError,
  AuthSession,
  LoginCredentials,
  PublicRegistrableRole,
  RegisterPayload,
  User,
} from '@/types';
import { STORAGE_KEYS } from '@/utils/constants';
import { generateId } from '@/utils/format';
import { useAppData } from './AppDataContext';

/**
 * AUTHENTICATION CONTEXT
 * ----------------------
 * - NEVER authenticates a user merely because they selected a role.
 * - Direct role-to-dashboard / quick-access login shortcuts are intentionally disabled.
 * - Credential verification MUST be performed by the Spring Boot backend via authService.
 * - When VITE_USE_MOCK_DATA=true (backend not connected), login() stays honestly
 *   unauthenticated and reports the required Spring Boot API contract.
 * - Registration NEVER creates a session; it stores the pending registration record
 *   (without storing passwords) and redirects the user to /login.
 * - SECURITY NOTE: Frontend ProtectedRoute guards are strictly a UX safeguard.
 *   Real authentication, password hashing, and role authorization MUST be enforced
 *   by Spring Security on the backend.
 */
export interface RegistrationResult {
  user: User;
  pendingApproval: boolean;
  submittedToBackend: boolean;
  message: string;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isMockMode: boolean;
  isMockSession: boolean;
  login: (credentials: LoginCredentials) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<RegistrationResult>;
  requestPasswordReset: (identifier: string) => Promise<string>;
  logout: () => Promise<void>;
  refreshCurrentUser: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isLegacyUnverifiedToken(token: string): boolean {
  return token.startsWith('preview-session-');
}

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawUser = window.localStorage.getItem(STORAGE_KEYS.AUTH_USER);
    const token = window.localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (!rawUser || !token) return null;

    // Reject and purge any legacy unverified shortcut token
    if (isLegacyUnverifiedToken(token)) {
      window.localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      window.localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      return null;
    }

    const user = JSON.parse(rawUser) as User;
    if (!user?.id || !user?.role) return null;
    return {
      user,
      token,
      expiresAt: '',
      isMockSession: false,
    };
  } catch {
    return null;
  }
}

function persistSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      window.localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      return;
    }
    window.localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(session.user));
    window.localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, session.token);
  } catch {
    // Ignore storage access errors gracefully
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { users, registerPreviewUser, addOwnerRequest } = useAppData();
  const isMockMode = isMockModeEnabled();

  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const refreshCurrentUser = useCallback(() => {
    setSession((prev) => {
      if (!prev) return null;
      const latest = users.find((u) => u.id === prev.user.id);
      if (!latest) return prev;
      const updated = { ...prev, user: latest };
      persistSession(updated);
      return updated;
    });
  }, [users]);

  useEffect(() => {
    // Clear any stale unverified session when running without a live backend
    if (isMockMode && session && isLegacyUnverifiedToken(session.token)) {
      setSession(null);
      persistSession(null);
    }
  }, [isMockMode, session]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<User> => {
      setIsLoading(true);
      try {
        if (isMockMode) {
          // Honest unauthenticated state: never pretend credential verification succeeded
          throw {
            success: false,
            message:
              'Backend authentication is not connected (VITE_USE_MOCK_DATA=true). Set VITE_USE_MOCK_DATA=false and connect your Spring Boot API endpoint POST /api/auth/login returning { success, message, data: { user, token, expiresAt } } to authenticate credentials.',
          } satisfies ApiError;
        }

        // Authenticate credentials strictly through the Spring Boot backend
        const response = await authService.login(credentials);
        const verifiedUser = response.data?.user;
        const verifiedToken = response.data?.token;

        if (!response.success || !verifiedUser?.id || !verifiedUser?.role || !verifiedToken) {
          throw {
            success: false,
            message:
              response.message || 'Authentication failed. Backend did not return a verified user and role.',
          } satisfies ApiError;
        }

        const apiSession: AuthSession = {
          user: verifiedUser,
          token: verifiedToken,
          expiresAt: response.data.expiresAt ?? '',
          isMockSession: false,
        };
        setSession(apiSession);
        persistSession(apiSession);
        return verifiedUser;
      } finally {
        setIsLoading(false);
      }
    },
    [isMockMode]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<RegistrationResult> => {
      // Defensive runtime check: Admin self-registration is strictly prohibited.
      const allowedPublicRoles: ReadonlyArray<PublicRegistrableRole> = [
        'FARMER',
        'OPERATOR',
        'OWNER',
      ];
      if (!allowedPublicRoles.includes(payload.role)) {
        throw {
          success: false,
          message: 'Admin accounts cannot be created via public self-registration.',
        } satisfies ApiError;
      }

      setIsLoading(true);
      try {
        if (!isMockMode) {
          const response = await authService.register(payload);
          const createdUser = response.data;
          const pendingApproval =
            payload.role === 'OWNER' || createdUser.status === 'PENDING_APPROVAL';

          // NEVER auto-login after registration; user must sign in with credentials
          return {
            user: createdUser,
            pendingApproval,
            submittedToBackend: true,
            message:
              response.message ||
              (pendingApproval
                ? 'Owner registration submitted and pending Admin approval.'
                : 'Registration successful. Please sign in with your credentials.'),
          };
        }

        // Unconnected mode: save registration record locally (NO password stored, NO session created)
        const now = new Date().toISOString();
        const isOwner = payload.role === 'OWNER';
        const pendingUser: User = {
          id: generateId(`USR-${payload.role.slice(0, 3)}`),
          fullName: payload.fullName.trim(),
          email: payload.email.trim().toLowerCase(),
          phone: payload.phone.trim(),
          role: payload.role,
          status: 'PENDING_APPROVAL',
          village: payload.village?.trim(),
          district: payload.district?.trim(),
          state: payload.state?.trim(),
          createdAt: now,
          isPreviewAccount: true,
        };

        registerPreviewUser(pendingUser);

        if (isOwner) {
          addOwnerRequest({
            applicantName: pendingUser.fullName,
            businessName: payload.businessName?.trim() || `${pendingUser.fullName} Rentals`,
            email: pendingUser.email,
            phone: pendingUser.phone,
            serviceArea: payload.serviceArea?.trim() || 'Pending confirmation',
            businessAddress: payload.businessAddress?.trim() || 'Pending confirmation',
            gstOrRegNumber: payload.gstOrRegNumber?.trim() || undefined,
            fleetSizeEstimate: 1,
          });
        }

        return {
          user: pendingUser,
          pendingApproval: true,
          submittedToBackend: false,
          message: isOwner
            ? 'Owner application saved as pending Admin approval (local state only — no backend record created and no password stored). Sign in once backend authentication is connected and your account is approved.'
            : `${payload.role.charAt(0) + payload.role.slice(1).toLowerCase()} registration request saved locally with role ${payload.role} (no backend record created and no password stored). Redirecting to Login — connect Spring Boot POST /api/auth/register & POST /api/auth/login for real account creation and sign-in.`,
        };
      } finally {
        setIsLoading(false);
      }
    },
    [isMockMode, registerPreviewUser, addOwnerRequest]
  );

  const requestPasswordReset = useCallback(
    async (identifier: string): Promise<string> => {
      if (!isMockMode) {
        const response = await authService.requestPasswordReset(identifier);
        return response.message;
      }
      return 'Backend authentication is not connected (VITE_USE_MOCK_DATA=true). Connect Spring Boot POST /api/auth/forgot-password to send real password reset instructions.';
    },
    [isMockMode]
  );

  const logout = useCallback(async () => {
    try {
      if (!isMockMode) {
        await authService.logout();
      }
    } catch {
      // Clear local session even if backend logout endpoint fails
    } finally {
      setSession(null);
      persistSession(null);
    }
  }, [isMockMode]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.user && session?.token),
      isLoading,
      isMockMode,
      isMockSession: false,
      login,
      register,
      requestPasswordReset,
      logout,
      refreshCurrentUser,
    }),
    [session, isLoading, isMockMode, login, register, requestPasswordReset, logout, refreshCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
