import axios, {
  AxiosHeaders,
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { ApiError, ApiResponse, BackendAuthResponse } from '@/types';
import { STORAGE_KEYS, USE_MOCK_DATA } from '@/utils/constants';
import { API_ENDPOINTS } from './endpoints';

/**
 * Base URL configured via VITE_API_BASE_URL in .env / .env.example.
 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export function isMockModeEnabled(): boolean {
  return USE_MOCK_DATA;
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export interface SessionLifecycleHandlers {
  onTokenRefreshed?: (auth: BackendAuthResponse) => void;
  onSessionExpired?: () => void;
}

let lifecycleHandlers: SessionLifecycleHandlers = {};
let activeRefreshPromise: Promise<string> | null = null;

export function registerSessionLifecycleHandlers(handlers: SessionLifecycleHandlers): void {
  lifecycleHandlers = handlers;
}

function getStorageTargets(): Storage[] {
  if (typeof window === 'undefined') return [];
  const targets: Storage[] = [];
  try {
    targets.push(window.localStorage);
  } catch {
    // Ignore inaccessible localStorage
  }
  try {
    targets.push(window.sessionStorage);
  } catch {
    // Ignore inaccessible sessionStorage
  }
  return targets;
}

export function readStoredAccessToken(): string | null {
  for (const storage of getStorageTargets()) {
    try {
      const value = storage.getItem(STORAGE_KEYS.AUTH_TOKEN);
      if (value) return value;
    } catch {
      // Ignore storage read failure
    }
  }
  return null;
}

export function readStoredRefreshToken(): string | null {
  for (const storage of getStorageTargets()) {
    try {
      const value = storage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      if (value) return value;
    } catch {
      // Ignore storage read failure
    }
  }
  return null;
}

export function writeStoredSessionTokens(auth: BackendAuthResponse, rememberMe?: boolean): void {
  if (typeof window === 'undefined') return;

  let persistInLocal = rememberMe;
  if (persistInLocal === undefined) {
    try {
      const storedRemember = window.localStorage.getItem(STORAGE_KEYS.REMEMBER_ME);
      const hasSessionToken = Boolean(window.sessionStorage.getItem(STORAGE_KEYS.AUTH_TOKEN));
      persistInLocal = storedRemember !== 'false' && !hasSessionToken;
    } catch {
      persistInLocal = true;
    }
  }

  const targetStorage = persistInLocal ? window.localStorage : window.sessionStorage;
  const otherStorage = persistInLocal ? window.sessionStorage : window.localStorage;
  const accessToken = auth.accessToken || auth.token;

  try {
    otherStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    otherStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    otherStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    otherStorage.removeItem(STORAGE_KEYS.AUTH_EXPIRES_AT);

    targetStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, accessToken);
    if (auth.refreshToken) {
      targetStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, auth.refreshToken);
    }
    if (auth.user) {
      targetStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(auth.user));
    }
    if (auth.expiresAt) {
      targetStorage.setItem(STORAGE_KEYS.AUTH_EXPIRES_AT, auth.expiresAt);
    }
    window.localStorage.setItem(STORAGE_KEYS.REMEMBER_ME, String(persistInLocal));
  } catch {
    // Ignore storage quota/access errors cleanly
  }
}

export function clearStoredSessionTokens(): void {
  for (const storage of getStorageTargets()) {
    try {
      storage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      storage.removeItem(STORAGE_KEYS.AUTH_USER);
      storage.removeItem(STORAGE_KEYS.AUTH_EXPIRES_AT);
    } catch {
      // Ignore storage access errors cleanly
    }
  }
}

const AUTH_NO_REFRESH_PATHS = [
  API_ENDPOINTS.AUTH.LOGIN,
  API_ENDPOINTS.AUTH.REGISTER,
  API_ENDPOINTS.AUTH.REFRESH,
  API_ENDPOINTS.AUTH.LOGOUT,
  API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
  API_ENDPOINTS.AUTH.RESET_PASSWORD,
];

function shouldSkipRefresh(config?: RetryableRequestConfig): boolean {
  if (!config || config._retry || isMockModeEnabled()) {
    return true;
  }
  const url = config.url ?? '';
  return AUTH_NO_REFRESH_PATHS.some((path) => url.includes(path));
}

async function performTokenRefresh(): Promise<string> {
  const refreshToken = readStoredRefreshToken();
  if (!refreshToken) {
    throw {
      success: false,
      statusCode: 401,
      message: 'Your session has expired. Please sign in again.',
    } satisfies ApiError;
  }

  // Use a direct axios call outside apiClient interceptors to avoid recursive 401 loops.
  const response = await axios.post<ApiResponse<BackendAuthResponse>>(
    `${API_BASE_URL}${API_ENDPOINTS.AUTH.REFRESH}`,
    { refreshToken },
    {
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }
  );

  const authData = response.data?.data;
  const nextAccessToken = authData?.accessToken || authData?.token;
  if (!response.data?.success || !authData || !nextAccessToken || !authData.refreshToken) {
    throw {
      success: false,
      statusCode: 401,
      message: response.data?.message || 'Unable to refresh session. Please sign in again.',
    } satisfies ApiError;
  }

  writeStoredSessionTokens(authData);
  lifecycleHandlers.onTokenRefreshed?.(authData);
  return nextAccessToken;
}

function getOrStartRefresh(): Promise<string> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = performTokenRefresh()
      .catch((err: unknown) => {
        clearStoredSessionTokens();
        lifecycleHandlers.onSessionExpired?.();
        throw normalizeApiError(err);
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }
  return activeRefreshPromise;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = readStoredAccessToken();
    if (token && !token.startsWith('preview-session-')) {
      const headers = AxiosHeaders.from(config.headers);
      headers.set('Authorization', `Bearer ${token}`);
      config.headers = headers;
    }
    return config;
  },
  (error: unknown) => Promise.reject(normalizeApiError(error))
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(normalizeApiError(error));
    }

    const status = error.response?.status;
    const originalConfig = error.config as RetryableRequestConfig | undefined;

    if (status === 401 && !shouldSkipRefresh(originalConfig) && originalConfig) {
      originalConfig._retry = true;
      try {
        const nextAccessToken = await getOrStartRefresh();
        const headers = AxiosHeaders.from(originalConfig.headers);
        headers.set('Authorization', `Bearer ${nextAccessToken}`);
        originalConfig.headers = headers;
        return await apiClient.request(originalConfig);
      } catch (refreshError: unknown) {
        return Promise.reject(normalizeApiError(refreshError));
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);

function defaultMessageForStatus(statusCode?: number): string {
  switch (statusCode) {
    case 400:
      return 'Please check the submitted details and try again.';
    case 401:
      return 'Authentication required or session expired. Please sign in.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'Requested resource was not found.';
    case 409:
      return 'This action conflicts with existing records or current status.';
    case 422:
      return 'The submitted data could not be processed. Please review all fields.';
    case 429:
      return 'Too many attempts. Please wait a moment and try again.';
    case 501:
      return 'This feature is not configured on the server.';
    case 500:
    case 502:
    case 503:
      return 'The server encountered an unexpected error. Please try again shortly.';
    default:
      return 'An unexpected API error occurred.';
  }
}

function sanitizeServerMessage(message: string, statusCode?: number): string {
  const looksInternal =
    /\b(PSQLException|SQLState|JDBC|Hibernate|org\.springframework|java\.lang\.|at com\.agrirent|SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+.+\s+SET)\b/i.test(
      message
    );
  if (looksInternal) {
    return defaultMessageForStatus(statusCode);
  }
  return message;
}

export function normalizeApiError(error: unknown): ApiError {
  if (
    typeof error === 'object' &&
    error !== null &&
    'success' in error &&
    (error as ApiError).success === false &&
    'message' in error
  ) {
    return error as ApiError;
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      message?: string;
      statusCode?: number;
      errors?: Record<string, string>;
    }>;

    const statusCode = axiosErr.response?.status ?? axiosErr.response?.data?.statusCode;
    const serverMessage = axiosErr.response?.data?.message;
    const fieldErrors = axiosErr.response?.data?.errors;

    if (serverMessage && typeof serverMessage === 'string') {
      return {
        success: false,
        message: sanitizeServerMessage(serverMessage, statusCode),
        statusCode,
        errors: fieldErrors,
      };
    }

    if (axiosErr.code === 'ECONNABORTED') {
      return {
        success: false,
        message: 'Request timed out. Please verify the backend server is reachable.',
        statusCode,
      };
    }

    if (!axiosErr.response) {
      return {
        success: false,
        message:
          'Unable to reach the Spring Boot API server. Verify it is running and check VITE_API_BASE_URL.',
      };
    }

    return {
      success: false,
      message: defaultMessageForStatus(statusCode),
      statusCode,
      errors: fieldErrors,
    };
  }

  if (error instanceof Error) {
    return {
      success: false,
      message: error.message,
    };
  }

  return {
    success: false,
    message: 'An unexpected error occurred.',
  };
}

/**
 * Guards Spring Boot service methods while mock mode is enabled.
 * Keeps mock data completely separate from real Axios service logic.
 */
export function assertBackendMode(serviceName: string): void {
  if (isMockModeEnabled()) {
    throw {
      success: false,
      message: `${serviceName} is in local preview mode (VITE_USE_MOCK_DATA=true). No live Spring Boot API call was sent.`,
    } satisfies ApiError;
  }
}
