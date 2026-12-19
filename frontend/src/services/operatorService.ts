import type {
  ApiResponse,
  BreakdownReport,
  Job,
  JobCompletionMetrics,
  MaintenanceTask,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/** Placeholder Operator API service — pending Spring Boot endpoint confirmation. */
export const operatorService = {
  async getAssignedJobs(): Promise<ApiResponse<Job[]>> {
    assertBackendMode('operatorService.getAssignedJobs');
    const response = await apiClient.get<ApiResponse<Job[]>>(API_ENDPOINTS.OPERATOR.JOBS);
    return response.data;
  },

  async startJob(jobId: string): Promise<ApiResponse<Job>> {
    assertBackendMode('operatorService.startJob');
    const response = await apiClient.post<ApiResponse<Job>>(
      API_ENDPOINTS.OPERATOR.START_JOB(jobId)
    );
    return response.data;
  },

  async updateJobProgress(jobId: string, progressPercent: number): Promise<ApiResponse<Job>> {
    assertBackendMode('operatorService.updateJobProgress');
    const response = await apiClient.patch<ApiResponse<Job>>(
      API_ENDPOINTS.OPERATOR.JOB_BY_ID(jobId),
      { progressPercent }
    );
    return response.data;
  },

  async completeJob(
    jobId: string,
    metrics: JobCompletionMetrics
  ): Promise<ApiResponse<Job>> {
    assertBackendMode('operatorService.completeJob');
    const response = await apiClient.post<ApiResponse<Job>>(
      API_ENDPOINTS.OPERATOR.COMPLETE_JOB(jobId),
      metrics
    );
    return response.data;
  },

  async submitBreakdownReport(
    payload: Omit<BreakdownReport, 'id' | 'status' | 'createdAt' | 'updatedAt'>
  ): Promise<ApiResponse<BreakdownReport>> {
    assertBackendMode('operatorService.submitBreakdownReport');
    const response = await apiClient.post<ApiResponse<BreakdownReport>>(
      API_ENDPOINTS.OPERATOR.BREAKDOWNS,
      payload
    );
    return response.data;
  },

  async getMaintenanceTasks(): Promise<ApiResponse<MaintenanceTask[]>> {
    assertBackendMode('operatorService.getMaintenanceTasks');
    const response = await apiClient.get<ApiResponse<MaintenanceTask[]>>(
      API_ENDPOINTS.OPERATOR.MAINTENANCE
    );
    return response.data;
  },

  async updateMaintenanceTask(
    taskId: string,
    payload: Partial<MaintenanceTask>
  ): Promise<ApiResponse<MaintenanceTask>> {
    assertBackendMode('operatorService.updateMaintenanceTask');
    const response = await apiClient.patch<ApiResponse<MaintenanceTask>>(
      API_ENDPOINTS.OPERATOR.MAINTENANCE_BY_ID(taskId),
      payload
    );
    return response.data;
  },
};
