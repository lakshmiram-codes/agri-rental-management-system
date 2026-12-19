import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  authService,
  clearStoredSessionTokens,
  isMockModeEnabled,
  readStoredAccessToken,
  readStoredRefreshToken,
  registerSessionLifecycleHandlers,
  writeStoredSessionTokens,
} from '@/services';
import type {
  ApiError,
  AuthSession,
  BackendAuthResponse,
  BackendRegisterRequest,
  BackendUserResponse,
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
 * - Credential verification MUST be performed by the Spring Boot backend via authService.
 * - Restores live sessions on page load via GET /api/auth/me (with automatic
 *   refresh-token rotation handled by apiClient on 401).
 * - Registration NEVER creates a session; it redirects the user to /login.
 * - SECURITY NOTE: Frontend ProtectedRoute guards are strictly a UX safeguard.
 *   Real authentication and role authorization are enforced by Spring Security.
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
  refreshCurrentUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isLegacyUnverifiedToken(token: string): boolean {
  return token.startsWith('preview-session-');
}

function mapBackendUser(u: BackendUserResponse): User {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    village: u.village ?? undefined,
    district: u.district ?? undefined,
    state: u.state ?? undefined,
    avatarUrl: u.avatarUrl ?? undefined,
    createdAt: u.createdAt,
    isPreviewAccount: false,
  };
}

function readStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const rawUser = storage.getItem(STORAGE_KEYS.AUTH_USER);
      if (rawUser) {
        const parsed = JSON.parse(rawUser) as User;
        if (parsed?.id && parsed?.role) {
          return parsed;
        }
      }
    } catch {
      // Ignore malformed stored user JSON
    }
  }
  return null;
}

function readStoredExpiresAt(): string {
  if (typeof window === 'undefined') return '';
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const value = storage.getItem(STORAGE_KEYS.AUTH_EXPIRES_AT);
      if (value) return value;
    } catch {
      // Ignore storage errors
    }
  }
  return '';
}

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  const token = readStoredAccessToken();
  const user = readStoredUser();
  if (!token || !user) return null;

  if (isLegacyUnverifiedToken(token)) {
    clearStoredSessionTokens();
    return null;
  }

  return {
    user,
    token,
    refreshToken: readStoredRefreshToken() ?? undefined,
    expiresAt: readStoredExpiresAt(),
    isMockSession: false,
  };
}

function buildSessionFromAuthResponse(auth: BackendAuthResponse): AuthSession {
  return {
    user: mapBackendUser(auth.user),
    token: auth.accessToken || auth.token,
    refreshToken: auth.refreshToken,
    expiresAt: auth.expiresAt ?? '',
    refreshExpiresAt: auth.refreshExpiresAt ?? '',
    isMockSession: false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { users, registerPreviewUser, addOwnerRequest } = useAppData();
  const isMockMode = isMockModeEnabled();

  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (isMockMode) return false;
    return Boolean(readStoredAccessToken() || readStoredRefreshToken());
  });

  useEffect(() => {
    registerSessionLifecycleHandlers({
      onTokenRefreshed: (auth) => {
        setSession(buildSessionFromAuthResponse(auth));
      },
      onSessionExpired: () => {
        setSession(null);
      },
    });
    return () => {
      registerSessionLifecycleHandlers({});
    };
  }, []);

  useEffect(() => {
    if (isMockMode) {
      if (session && isLegacyUnverifiedToken(session.token)) {
        clearStoredSessionTokens();
        setSession(null);
      }
      return;
    }

    const storedAccess = readStoredAccessToken();
    const storedRefresh = readStoredRefreshToken();
    if (!storedAccess && !storedRefresh) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    authService
      .getCurrentUser()
      .then((response) => {
        if (cancelled) return;
        const verifiedUser = mapBackendUser(response.data);
        if (verifiedUser.status !== 'ACTIVE') {
          clearStoredSessionTokens();
          setSession(null);
          return;
        }

        const latestToken = readStoredAccessToken() ?? '';
        const latestRefresh = readStoredRefreshToken() ?? undefined;
        if (!latestToken) {
          clearStoredSessionTokens();
          setSession(null);
          return;
        }

        const nextSession: AuthSession = {
          user: verifiedUser,
          token: latestToken,
          refreshToken: latestRefresh,
          expiresAt: readStoredExpiresAt(),
          isMockSession: false,
        };
        setSession(nextSession);

        try {
          const targetStorage = window.sessionStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)
            ? window.sessionStorage
            : window.localStorage;
          targetStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(verifiedUser));
        } catch {
          // Ignore storage write error
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const apiErr = err as ApiError;
        if (apiErr.statusCode === 401 || apiErr.statusCode === 403 || !readStoredAccessToken()) {
          clearStoredSessionTokens();
          setSession(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isMockMode]);

  const refreshCurrentUser = useCallback(async () => {
    if (isMockMode) {
      setSession((prev) => {
        if (!prev) return null;
        const latest = users.find((u) => u.id === prev.user.id);
        if (!latest) return prev;
        const updated = { ...prev, user: latest };
        try {
          window.localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(latest));
        } catch {
          // Ignore storage errors
        }
        return updated;
      });
      return;
    }

    const response = await authService.getCurrentUser();
    const verifiedUser = mapBackendUser(response.data);
    setSession((prev) => {
      if (!prev) return null;
      return { ...prev, user: verifiedUser };
    });
  }, [isMockMode, users]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<User> => {
      setIsLoading(true);
      try {
        if (isMockMode) {
          throw {
            success: false,
            message:
              'Backend authentication is not connected (VITE_USE_MOCK_DATA=true). Set VITE_USE_MOCK_DATA=false to sign in against the Spring Boot API.',
          } satisfies ApiError;
        }

        const response = await authService.login({
          identifier: credentials.identifier.trim(),
          password: credentials.password,
          rememberMe: credentials.rememberMe,
        });

        const authData = response.data;
        const verifiedToken = authData?.accessToken || authData?.token;
        const verifiedUser = authData?.user ? mapBackendUser(authData.user) : null;

        if (!response.success || !verifiedUser?.id || !verifiedUser?.role || !verifiedToken) {
          throw {
            success: false,
            message:
              response.message ||
              'Authentication failed. Backend did not return a verified user and token.',
          } satisfies ApiError;
        }

        writeStoredSessionTokens(authData, credentials.rememberMe);
        const apiSession = buildSessionFromAuthResponse(authData);
        setSession(apiSession);
        return verifiedUser;
      } finally {
        setIsLoading(false);
      }
    },
    [isMockMode]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<RegistrationResult> => {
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
          const requestBody: BackendRegisterRequest = {
            role: payload.role,
            fullName: payload.fullName.trim(),
            email: payload.email.trim(),
            phone: payload.phone.trim(),
            password: payload.password,
            confirmPassword: payload.confirmPassword,
            village: payload.village?.trim() || undefined,
            district: payload.district?.trim() || undefined,
            state: payload.state?.trim() || undefined,
            licenseNumber:
              payload.role === 'OPERATOR' ? payload.licenseNumber?.trim() : undefined,
            experienceYears:
              payload.role === 'OPERATOR' ? payload.experienceYears : undefined,
            skills: payload.role === 'OPERATOR' ? payload.skills?.trim() || undefined : undefined,
            businessName:
              payload.role === 'OWNER' ? payload.businessName?.trim() : undefined,
            businessAddress:
              payload.role === 'OWNER' ? payload.businessAddress?.trim() : undefined,
            serviceArea:
              payload.role === 'OWNER' ? payload.serviceArea?.trim() : undefined,
            gstOrRegNumber:
              payload.role === 'OWNER' ? payload.gstOrRegNumber?.trim() || undefined : undefined,
          };

          const response = await authService.register(requestBody);
          const createdUser = mapBackendUser(response.data);
          const pendingApproval =
            payload.role === 'OWNER' || createdUser.status === 'PENDING_APPROVAL';

          // Registration never auto-logs in; redirect user to /login.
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
            ? 'Owner application saved as pending Admin approval (local preview state only).'
            : `${payload.role.charAt(0) + payload.role.slice(1).toLowerCase()} registration request saved in local preview state.`,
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
        const response = await authService.requestPasswordReset(identifier.trim());
        return response.message;
      }
      return 'Backend authentication is not connected (VITE_USE_MOCK_DATA=true). Password reset requires a configured email/SMS delivery provider on the backend.';
    },
    [isMockMode]
  );

  const logout = useCallback(async () => {
    const refreshToken = readStoredRefreshToken() ?? undefined;
    try {
      if (!isMockMode && readStoredAccessToken()) {
        await authService.logout(refreshToken);
      }
    } catch {
      // Always clear local session even if backend logout fails or token already expired
    } finally {
      clearStoredSessionTokens();
      setSession(null);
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
