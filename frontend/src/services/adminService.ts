import type {
  AccountStatus,
  AdminDashboardResponse,
  ApiResponse,
  ApprovalStatus,
  BackendAuditLogResponse,
  BackendPlatformSettingsResponse,
  BackendUserResponse,
  OwnerApprovalResponse,
  PaginatedResponse,
  PlatformMonitoringResponse,
  UpdatePlatformSettingsRequest,
  UserRole,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

export interface AdminUsersQuery {
  role?: UserRole;
  status?: AccountStatus;
  page?: number;
  size?: number;
}

/**
 * Admin API service aligned with AdminController (/api/admin/*).
 * Keeps platform administration strictly isolated from private vendor financial records.
 */
export const adminService = {
  async getDashboard(): Promise<ApiResponse<AdminDashboardResponse>> {
    assertBackendMode('adminService.getDashboard');
    const response = await apiClient.get<ApiResponse<AdminDashboardResponse>>(
      API_ENDPOINTS.ADMIN.DASHBOARD
    );
    return response.data;
  },

  async getUsers(
    params?: AdminUsersQuery
  ): Promise<ApiResponse<PaginatedResponse<BackendUserResponse>>> {
    assertBackendMode('adminService.getUsers');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<BackendUserResponse>>
    >(API_ENDPOINTS.ADMIN.USERS, { params });
    return response.data;
  },

  async getUserById(userId: string): Promise<ApiResponse<BackendUserResponse>> {
    assertBackendMode('adminService.getUserById');
    const response = await apiClient.get<ApiResponse<BackendUserResponse>>(
      API_ENDPOINTS.ADMIN.USER_BY_ID(userId)
    );
    return response.data;
  },

  async updateUserStatus(
    userId: string,
    status: AccountStatus
  ): Promise<ApiResponse<BackendUserResponse>> {
    assertBackendMode('adminService.updateUserStatus');
    const response = await apiClient.patch<ApiResponse<BackendUserResponse>>(
      API_ENDPOINTS.ADMIN.USER_STATUS(userId),
      { status }
    );
    return response.data;
  },

  async updateUserRole(
    userId: string,
    role: UserRole
  ): Promise<ApiResponse<BackendUserResponse>> {
    assertBackendMode('adminService.updateUserRole');
    const response = await apiClient.patch<ApiResponse<BackendUserResponse>>(
      API_ENDPOINTS.ADMIN.USER_ROLE(userId),
      { role }
    );
    return response.data;
  },

  async getOwnerApprovals(
    status?: ApprovalStatus
  ): Promise<ApiResponse<OwnerApprovalResponse[]>> {
    assertBackendMode('adminService.getOwnerApprovals');
    const response = await apiClient.get<ApiResponse<OwnerApprovalResponse[]>>(
      API_ENDPOINTS.ADMIN.OWNER_APPROVALS,
      { params: status ? { status } : undefined }
    );
    return response.data;
  },

  async approveOwner(
    ownerProfileId: string,
    reviewNotes?: string
  ): Promise<ApiResponse<OwnerApprovalResponse>> {
    assertBackendMode('adminService.approveOwner');
    const response = await apiClient.patch<ApiResponse<OwnerApprovalResponse>>(
      API_ENDPOINTS.ADMIN.OWNER_APPROVE(ownerProfileId),
      reviewNotes ? { reviewNotes } : {}
    );
    return response.data;
  },

  async rejectOwner(
    ownerProfileId: string,
    reviewNotes?: string
  ): Promise<ApiResponse<OwnerApprovalResponse>> {
    assertBackendMode('adminService.rejectOwner');
    const response = await apiClient.patch<ApiResponse<OwnerApprovalResponse>>(
      API_ENDPOINTS.ADMIN.OWNER_REJECT(ownerProfileId),
      reviewNotes ? { reviewNotes } : {}
    );
    return response.data;
  },

  async getPlatformMonitoring(): Promise<ApiResponse<PlatformMonitoringResponse>> {
    assertBackendMode('adminService.getPlatformMonitoring');
    const response = await apiClient.get<ApiResponse<PlatformMonitoringResponse>>(
      API_ENDPOINTS.ADMIN.MONITORING
    );
    return response.data;
  },

  async getAuditLogs(
    page = 0,
    size = 20
  ): Promise<ApiResponse<PaginatedResponse<BackendAuditLogResponse>>> {
    assertBackendMode('adminService.getAuditLogs');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<BackendAuditLogResponse>>
    >(API_ENDPOINTS.ADMIN.AUDIT_LOGS, { params: { page, size } });
    return response.data;
  },

  async getSettings(): Promise<ApiResponse<BackendPlatformSettingsResponse>> {
    assertBackendMode('adminService.getSettings');
    const response = await apiClient.get<ApiResponse<BackendPlatformSettingsResponse>>(
      API_ENDPOINTS.ADMIN.SETTINGS
    );
    return response.data;
  },

  async updateSettings(
    payload: UpdatePlatformSettingsRequest
  ): Promise<ApiResponse<BackendPlatformSettingsResponse>> {
    assertBackendMode('adminService.updateSettings');
    const response = await apiClient.put<ApiResponse<BackendPlatformSettingsResponse>>(
      API_ENDPOINTS.ADMIN.SETTINGS,
      payload
    );
    return response.data;
  },
};
