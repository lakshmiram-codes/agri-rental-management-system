import type {
  ApiResponse,
  AuthSession,
  LoginCredentials,
  RegisterPayload,
  User,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Auth API service (placeholder Spring Boot contract).
 * Real authentication/authorization must be enforced by the backend.
 * In local preview mode (VITE_USE_MOCK_DATA=true), AuthContext handles mock sessions separately.
 */
export const authService = {
  async login(credentials: LoginCredentials): Promise<ApiResponse<AuthSession>> {
    assertBackendMode('authService.login');
    const response = await apiClient.post<ApiResponse<AuthSession>>(
      API_ENDPOINTS.AUTH.LOGIN,
      credentials
    );
    return response.data;
  },

  async register(payload: RegisterPayload): Promise<ApiResponse<User>> {
    assertBackendMode('authService.register');
    const response = await apiClient.post<ApiResponse<User>>(
      API_ENDPOINTS.AUTH.REGISTER,
      payload
    );
    return response.data;
  },

  async getCurrentUser(): Promise<ApiResponse<User>> {
    assertBackendMode('authService.getCurrentUser');
    const response = await apiClient.get<ApiResponse<User>>(API_ENDPOINTS.AUTH.ME);
    return response.data;
  },

  async requestPasswordReset(emailOrPhone: string): Promise<ApiResponse<null>> {
    assertBackendMode('authService.requestPasswordReset');
    const response = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
      { identifier: emailOrPhone }
    );
    return response.data;
  },

  async logout(): Promise<ApiResponse<null>> {
    assertBackendMode('authService.logout');
    const response = await apiClient.post<ApiResponse<null>>(API_ENDPOINTS.AUTH.LOGOUT);
    return response.data;
  },
};
