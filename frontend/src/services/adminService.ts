import type {
  AccountStatus,
  ApiResponse,
  AuditLog,
  OwnerRegistrationRequest,
  PlatformSettings,
  User,
  UserRole,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Placeholder Admin API service — pending Spring Boot endpoint confirmation.
 * Keeps platform administration isolated from private vendor financial records.
 */
export const adminService = {
  async getUsers(): Promise<ApiResponse<User[]>> {
    assertBackendMode('adminService.getUsers');
    const response = await apiClient.get<ApiResponse<User[]>>(API_ENDPOINTS.ADMIN.USERS);
    return response.data;
  },

  async updateUserStatus(userId: string, status: AccountStatus): Promise<ApiResponse<User>> {
    assertBackendMode('adminService.updateUserStatus');
    const response = await apiClient.patch<ApiResponse<User>>(
      API_ENDPOINTS.ADMIN.USER_BY_ID(userId),
      { status }
    );
    return response.data;
  },

  async updateUserRole(userId: string, role: UserRole): Promise<ApiResponse<User>> {
    assertBackendMode('adminService.updateUserRole');
    const response = await apiClient.patch<ApiResponse<User>>(
      API_ENDPOINTS.ADMIN.USER_BY_ID(userId),
      { role }
    );
    return response.data;
  },

  async getOwnerRequests(): Promise<ApiResponse<OwnerRegistrationRequest[]>> {
    assertBackendMode('adminService.getOwnerRequests');
    const response = await apiClient.get<ApiResponse<OwnerRegistrationRequest[]>>(
      API_ENDPOINTS.ADMIN.OWNER_REQUESTS
    );
    return response.data;
  },

  async reviewOwnerRequest(
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewNotes?: string
  ): Promise<ApiResponse<OwnerRegistrationRequest>> {
    assertBackendMode('adminService.reviewOwnerRequest');
    const response = await apiClient.post<ApiResponse<OwnerRegistrationRequest>>(
      API_ENDPOINTS.ADMIN.OWNER_REQUEST_REVIEW(requestId),
      { decision, reviewNotes }
    );
    return response.data;
  },

  async getAuditLogs(): Promise<ApiResponse<AuditLog[]>> {
    assertBackendMode('adminService.getAuditLogs');
    const response = await apiClient.get<ApiResponse<AuditLog[]>>(
      API_ENDPOINTS.ADMIN.AUDIT_LOGS
    );
    return response.data;
  },

  async getSettings(): Promise<ApiResponse<PlatformSettings>> {
    assertBackendMode('adminService.getSettings');
    const response = await apiClient.get<ApiResponse<PlatformSettings>>(
      API_ENDPOINTS.ADMIN.SETTINGS
    );
    return response.data;
  },

  async updateSettings(
    payload: Partial<PlatformSettings>
  ): Promise<ApiResponse<PlatformSettings>> {
    assertBackendMode('adminService.updateSettings');
    const response = await apiClient.put<ApiResponse<PlatformSettings>>(
      API_ENDPOINTS.ADMIN.SETTINGS,
      payload
    );
    return response.data;
  },
};
