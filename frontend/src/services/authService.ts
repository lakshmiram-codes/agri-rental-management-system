import type {
  ApiResponse,
  BackendAuthResponse,
  BackendRegisterRequest,
  BackendUserResponse,
  LoginCredentials,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Auth API service aligned with Spring Boot AuthController (/api/auth/*).
 * Real authentication/authorization is enforced by Spring Security on the backend.
 */
export const authService = {
  async login(credentials: LoginCredentials): Promise<ApiResponse<BackendAuthResponse>> {
    assertBackendMode('authService.login');
    const response = await apiClient.post<ApiResponse<BackendAuthResponse>>(
      API_ENDPOINTS.AUTH.LOGIN,
      credentials
    );
    return response.data;
  },

  async register(
    payload: BackendRegisterRequest
  ): Promise<ApiResponse<BackendUserResponse>> {
    assertBackendMode('authService.register');
    const response = await apiClient.post<ApiResponse<BackendUserResponse>>(
      API_ENDPOINTS.AUTH.REGISTER,
      payload
    );
    return response.data;
  },

  async refresh(refreshToken: string): Promise<ApiResponse<BackendAuthResponse>> {
    assertBackendMode('authService.refresh');
    const response = await apiClient.post<ApiResponse<BackendAuthResponse>>(
      API_ENDPOINTS.AUTH.REFRESH,
      { refreshToken }
    );
    return response.data;
  },

  async getCurrentUser(): Promise<ApiResponse<BackendUserResponse>> {
    assertBackendMode('authService.getCurrentUser');
    const response = await apiClient.get<ApiResponse<BackendUserResponse>>(
      API_ENDPOINTS.AUTH.ME
    );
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

  async logout(refreshToken?: string): Promise<ApiResponse<null>> {
    assertBackendMode('authService.logout');
    const body = refreshToken ? { refreshToken } : undefined;
    const response = await apiClient.post<ApiResponse<null>>(
      API_ENDPOINTS.AUTH.LOGOUT,
      body
    );
    return response.data;
  },
};
