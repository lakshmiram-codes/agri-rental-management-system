import type {
  ApiResponse,
  BackendBookingConflictResponse,
  BackendBookingResponse,
  BackendJobResponse,
  BackendMaintenanceTaskResponse,
  BackendOwnerAnalyticsResponse,
  BackendShortageAlertResponse,
  BreakdownDetailResponse,
  BreakdownStatus,
  BusinessLocationRequest,
  BusinessLocationResponse,
  ConflictAlternativesResponse,
  ConflictStatus,
  CreateMaintenanceTaskRequest,
  CreateOperatorRequest,
  OperatorProfileResponse,
  OwnerBusinessResponse,
  ResolveConflictRequest,
  ResolveWaitlistRequest,
  ReviewBreakdownRequest,
  ShortageStatus,
  UpdateBusinessRequest,
  UpdateMaintenanceTaskRequest,
  UpdateOperatorRequest,
  WaitlistEntryResponse,
  WaitlistStatus,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Owner API service aligned with OwnerBusinessController, OwnerOperatorController,
 * OwnerSchedulingController, and OwnerMaintenanceController.
 */
export const ownerService = {
  async getBusiness(): Promise<ApiResponse<OwnerBusinessResponse>> {
    assertBackendMode('ownerService.getBusiness');
    const response = await apiClient.get<ApiResponse<OwnerBusinessResponse>>(
      API_ENDPOINTS.OWNER.BUSINESS
    );
    return response.data;
  },

  async updateBusiness(
    payload: UpdateBusinessRequest
  ): Promise<ApiResponse<OwnerBusinessResponse>> {
    assertBackendMode('ownerService.updateBusiness');
    const response = await apiClient.put<ApiResponse<OwnerBusinessResponse>>(
      API_ENDPOINTS.OWNER.BUSINESS,
      payload
    );
    return response.data;
  },

  async getLocations(): Promise<ApiResponse<BusinessLocationResponse[]>> {
    assertBackendMode('ownerService.getLocations');
    const response = await apiClient.get<ApiResponse<BusinessLocationResponse[]>>(
      API_ENDPOINTS.OWNER.LOCATIONS
    );
    return response.data;
  },

  async addLocation(
    payload: BusinessLocationRequest
  ): Promise<ApiResponse<BusinessLocationResponse>> {
    assertBackendMode('ownerService.addLocation');
    const response = await apiClient.post<ApiResponse<BusinessLocationResponse>>(
      API_ENDPOINTS.OWNER.LOCATIONS,
      payload
    );
    return response.data;
  },

  async deleteLocation(locationId: string): Promise<ApiResponse<null>> {
    assertBackendMode('ownerService.deleteLocation');
    const response = await apiClient.delete<ApiResponse<null>>(
      API_ENDPOINTS.OWNER.LOCATION_BY_ID(locationId)
    );
    return response.data;
  },

  async getOperators(): Promise<ApiResponse<OperatorProfileResponse[]>> {
    assertBackendMode('ownerService.getOperators');
    const response = await apiClient.get<ApiResponse<OperatorProfileResponse[]>>(
      API_ENDPOINTS.OWNER.OPERATORS
    );
    return response.data;
  },

  async createOperator(
    payload: CreateOperatorRequest
  ): Promise<ApiResponse<OperatorProfileResponse>> {
    assertBackendMode('ownerService.createOperator');
    const response = await apiClient.post<ApiResponse<OperatorProfileResponse>>(
      API_ENDPOINTS.OWNER.OPERATORS,
      payload
    );
    return response.data;
  },

  async getOperator(operatorId: string): Promise<ApiResponse<OperatorProfileResponse>> {
    assertBackendMode('ownerService.getOperator');
    const response = await apiClient.get<ApiResponse<OperatorProfileResponse>>(
      API_ENDPOINTS.OWNER.OPERATOR_BY_ID(operatorId)
    );
    return response.data;
  },

  async updateOperator(
    operatorId: string,
    payload: UpdateOperatorRequest
  ): Promise<ApiResponse<OperatorProfileResponse>> {
    assertBackendMode('ownerService.updateOperator');
    const response = await apiClient.put<ApiResponse<OperatorProfileResponse>>(
      API_ENDPOINTS.OWNER.OPERATOR_BY_ID(operatorId),
      payload
    );
    return response.data;
  },

  async deactivateOperator(operatorId: string): Promise<ApiResponse<null>> {
    assertBackendMode('ownerService.deactivateOperator');
    const response = await apiClient.delete<ApiResponse<null>>(
      API_ENDPOINTS.OWNER.OPERATOR_BY_ID(operatorId)
    );
    return response.data;
  },

  async assignOperatorToJob(
    jobId: string,
    operatorId: string
  ): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('ownerService.assignOperatorToJob');
    const response = await apiClient.post<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OWNER.ASSIGN_OPERATOR_TO_JOB(jobId),
      { operatorId }
    );
    return response.data;
  },

  async assignOperatorToBooking(
    bookingId: string,
    operatorId: string
  ): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('ownerService.assignOperatorToBooking');
    const response = await apiClient.post<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OWNER.ASSIGN_OPERATOR_TO_BOOKING(bookingId),
      { operatorId }
    );
    return response.data;
  },

  async getShortages(
    status?: ShortageStatus
  ): Promise<ApiResponse<BackendShortageAlertResponse[]>> {
    assertBackendMode('ownerService.getShortages');
    const response = await apiClient.get<ApiResponse<BackendShortageAlertResponse[]>>(
      API_ENDPOINTS.OWNER.SHORTAGES,
      { params: status ? { status } : undefined }
    );
    return response.data;
  },

  async getWaitlist(status?: WaitlistStatus): Promise<ApiResponse<WaitlistEntryResponse[]>> {
    assertBackendMode('ownerService.getWaitlist');
    const response = await apiClient.get<ApiResponse<WaitlistEntryResponse[]>>(
      API_ENDPOINTS.OWNER.WAITLIST,
      { params: status ? { status } : undefined }
    );
    return response.data;
  },

  async resolveWaitlist(
    entryId: string,
    payload: ResolveWaitlistRequest
  ): Promise<ApiResponse<WaitlistEntryResponse>> {
    assertBackendMode('ownerService.resolveWaitlist');
    const response = await apiClient.post<ApiResponse<WaitlistEntryResponse>>(
      API_ENDPOINTS.OWNER.WAITLIST_RESOLVE(entryId),
      payload
    );
    return response.data;
  },

  async getConflicts(
    status?: ConflictStatus
  ): Promise<ApiResponse<BackendBookingConflictResponse[]>> {
    assertBackendMode('ownerService.getConflicts');
    const response = await apiClient.get<ApiResponse<BackendBookingConflictResponse[]>>(
      API_ENDPOINTS.OWNER.CONFLICTS,
      { params: status ? { status } : undefined }
    );
    return response.data;
  },

  async getConflictAlternatives(
    conflictId: string
  ): Promise<ApiResponse<ConflictAlternativesResponse>> {
    assertBackendMode('ownerService.getConflictAlternatives');
    const response = await apiClient.get<ApiResponse<ConflictAlternativesResponse>>(
      API_ENDPOINTS.OWNER.CONFLICT_ALTERNATIVES(conflictId)
    );
    return response.data;
  },

  async resolveConflict(
    conflictId: string,
    payload: ResolveConflictRequest
  ): Promise<ApiResponse<BackendBookingConflictResponse>> {
    assertBackendMode('ownerService.resolveConflict');
    const response = await apiClient.post<ApiResponse<BackendBookingConflictResponse>>(
      API_ENDPOINTS.OWNER.CONFLICT_RESOLVE(conflictId),
      payload
    );
    return response.data;
  },

  async getBreakdowns(
    status?: BreakdownStatus
  ): Promise<ApiResponse<BreakdownDetailResponse[]>> {
    assertBackendMode('ownerService.getBreakdowns');
    const response = await apiClient.get<ApiResponse<BreakdownDetailResponse[]>>(
      API_ENDPOINTS.OWNER.BREAKDOWNS,
      { params: status ? { status } : undefined }
    );
    return response.data;
  },

  async getBreakdownById(breakdownId: string): Promise<ApiResponse<BreakdownDetailResponse>> {
    assertBackendMode('ownerService.getBreakdownById');
    const response = await apiClient.get<ApiResponse<BreakdownDetailResponse>>(
      API_ENDPOINTS.OWNER.BREAKDOWN_BY_ID(breakdownId)
    );
    return response.data;
  },

  async reviewBreakdown(
    breakdownId: string,
    payload: ReviewBreakdownRequest
  ): Promise<ApiResponse<BreakdownDetailResponse>> {
    assertBackendMode('ownerService.reviewBreakdown');
    const response = await apiClient.patch<ApiResponse<BreakdownDetailResponse>>(
      API_ENDPOINTS.OWNER.BREAKDOWN_REVIEW(breakdownId),
      payload
    );
    return response.data;
  },

  async getMaintenanceTasks(): Promise<ApiResponse<BackendMaintenanceTaskResponse[]>> {
    assertBackendMode('ownerService.getMaintenanceTasks');
    const response = await apiClient.get<ApiResponse<BackendMaintenanceTaskResponse[]>>(
      API_ENDPOINTS.OWNER.MAINTENANCE
    );
    return response.data;
  },

  async createMaintenanceTask(
    payload: CreateMaintenanceTaskRequest
  ): Promise<ApiResponse<BackendMaintenanceTaskResponse>> {
    assertBackendMode('ownerService.createMaintenanceTask');
    const response = await apiClient.post<ApiResponse<BackendMaintenanceTaskResponse>>(
      API_ENDPOINTS.OWNER.MAINTENANCE,
      payload
    );
    return response.data;
  },

  async updateMaintenanceTask(
    taskId: string,
    payload: UpdateMaintenanceTaskRequest
  ): Promise<ApiResponse<BackendMaintenanceTaskResponse>> {
    assertBackendMode('ownerService.updateMaintenanceTask');
    const response = await apiClient.patch<ApiResponse<BackendMaintenanceTaskResponse>>(
      API_ENDPOINTS.OWNER.MAINTENANCE_BY_ID(taskId),
      payload
    );
    return response.data;
  },

  async getAnalytics(params?: {
    fromDate?: string;
    toDate?: string;
  }): Promise<ApiResponse<BackendOwnerAnalyticsResponse>> {
    assertBackendMode('ownerService.getAnalytics');
    const response = await apiClient.get<ApiResponse<BackendOwnerAnalyticsResponse>>(
      API_ENDPOINTS.OWNER.ANALYTICS,
      { params }
    );
    return response.data;
  },
};

export type { BackendBookingResponse };
