import type {
  ApiResponse,
  BackendBreakdownReportResponse,
  BackendJobResponse,
  BackendMaintenanceTaskResponse,
  CompleteJobRequest,
  CreateBreakdownReportRequest,
  OperatorProfileResponse,
  UpdateMaintenanceTaskRequest,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Operator API service aligned with OperatorController (/api/operator/*)
 * and OperatorMaintenanceController (/api/operator/maintenance-tasks/*).
 */
export const operatorService = {
  async getProfile(): Promise<ApiResponse<OperatorProfileResponse>> {
    assertBackendMode('operatorService.getProfile');
    const response = await apiClient.get<ApiResponse<OperatorProfileResponse>>(
      API_ENDPOINTS.OPERATOR.ME
    );
    return response.data;
  },

  async getAssignedJobs(): Promise<ApiResponse<BackendJobResponse[]>> {
    assertBackendMode('operatorService.getAssignedJobs');
    const response = await apiClient.get<ApiResponse<BackendJobResponse[]>>(
      API_ENDPOINTS.OPERATOR.JOBS
    );
    return response.data;
  },

  async getAssignedJob(jobId: string): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('operatorService.getAssignedJob');
    const response = await apiClient.get<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OPERATOR.JOB_BY_ID(jobId)
    );
    return response.data;
  },

  async startJob(jobId: string): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('operatorService.startJob');
    const response = await apiClient.patch<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OPERATOR.START_JOB(jobId)
    );
    return response.data;
  },

  async updateJobProgress(
    jobId: string,
    progressPercent: number
  ): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('operatorService.updateJobProgress');
    const response = await apiClient.patch<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OPERATOR.JOB_PROGRESS(jobId),
      { progressPercent }
    );
    return response.data;
  },

  async completeJob(
    jobId: string,
    payload: CompleteJobRequest
  ): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('operatorService.completeJob');
    const response = await apiClient.post<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OPERATOR.COMPLETE_JOB(jobId),
      payload
    );
    return response.data;
  },

  async submitBreakdownReport(
    payload: CreateBreakdownReportRequest
  ): Promise<ApiResponse<BackendBreakdownReportResponse>> {
    assertBackendMode('operatorService.submitBreakdownReport');
    const response = await apiClient.post<ApiResponse<BackendBreakdownReportResponse>>(
      API_ENDPOINTS.OPERATOR.BREAKDOWNS,
      payload
    );
    return response.data;
  },

  async getBreakdownReports(): Promise<ApiResponse<BackendBreakdownReportResponse[]>> {
    assertBackendMode('operatorService.getBreakdownReports');
    const response = await apiClient.get<ApiResponse<BackendBreakdownReportResponse[]>>(
      API_ENDPOINTS.OPERATOR.BREAKDOWNS
    );
    return response.data;
  },

  async getMaintenanceTasks(): Promise<ApiResponse<BackendMaintenanceTaskResponse[]>> {
    assertBackendMode('operatorService.getMaintenanceTasks');
    const response = await apiClient.get<ApiResponse<BackendMaintenanceTaskResponse[]>>(
      API_ENDPOINTS.OPERATOR.MAINTENANCE
    );
    return response.data;
  },

  async updateMaintenanceTask(
    taskId: string,
    payload: UpdateMaintenanceTaskRequest
  ): Promise<ApiResponse<BackendMaintenanceTaskResponse>> {
    assertBackendMode('operatorService.updateMaintenanceTask');
    const response = await apiClient.patch<ApiResponse<BackendMaintenanceTaskResponse>>(
      API_ENDPOINTS.OPERATOR.MAINTENANCE_BY_ID(taskId),
      payload
    );
    return response.data;
  },
};
