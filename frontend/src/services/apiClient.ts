import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { ApiError } from '@/types';
import { STORAGE_KEYS, USE_MOCK_DATA } from '@/utils/constants';

/**
 * Base URL configured via VITE_API_BASE_URL in .env / .env.example.
 * Backend Spring Boot API is NOT connected in local preview/mock mode.
 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export function isMockModeEnabled(): boolean {
  return USE_MOCK_DATA;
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
    try {
      const token = window.localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore storage access failures cleanly
    }
    return config;
  },
  (error: unknown) => Promise.reject(normalizeApiError(error))
);

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeApiError(error))
);

export function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      message?: string;
      errors?: Record<string, string>;
    }>;

    const statusCode = axiosErr.response?.status;
    const serverMessage = axiosErr.response?.data?.message;
    const fieldErrors = axiosErr.response?.data?.errors;

    if (serverMessage) {
      return {
        success: false,
        message: serverMessage,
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
          'Unable to reach the Spring Boot API server. Check VITE_API_BASE_URL or enable local preview mode (VITE_USE_MOCK_DATA=true).',
      };
    }

    return {
      success: false,
      message: axiosErr.message || 'An unexpected API error occurred.',
      statusCode,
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
 * Guards placeholder Spring Boot service methods while mock mode is enabled.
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
