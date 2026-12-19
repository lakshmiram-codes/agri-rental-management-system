import type {
  ApiResponse,
  BreakdownReport,
  ConflictAlert,
  MaintenanceTask,
  MonthlyMetricPoint,
  Operator,
  ShortageAlert,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

export interface OwnerAnalyticsResponse {
  monthlyRevenue: MonthlyMetricPoint[];
  monthlyBookings: MonthlyMetricPoint[];
  equipmentUsage: MonthlyMetricPoint[];
}

/** Placeholder Owner API service — pending Spring Boot endpoint confirmation. */
export const ownerService = {
  async getOperators(): Promise<ApiResponse<Operator[]>> {
    assertBackendMode('ownerService.getOperators');
    const response = await apiClient.get<ApiResponse<Operator[]>>(
      API_ENDPOINTS.OWNER.OPERATORS
    );
    return response.data;
  },

  async addOperator(payload: Partial<Operator>): Promise<ApiResponse<Operator>> {
    assertBackendMode('ownerService.addOperator');
    const response = await apiClient.post<ApiResponse<Operator>>(
      API_ENDPOINTS.OWNER.OPERATORS,
      payload
    );
    return response.data;
  },

  async updateOperator(
    operatorId: string,
    payload: Partial<Operator>
  ): Promise<ApiResponse<Operator>> {
    assertBackendMode('ownerService.updateOperator');
    const response = await apiClient.put<ApiResponse<Operator>>(
      API_ENDPOINTS.OWNER.OPERATOR_BY_ID(operatorId),
      payload
    );
    return response.data;
  },

  async getShortages(): Promise<ApiResponse<ShortageAlert[]>> {
    assertBackendMode('ownerService.getShortages');
    const response = await apiClient.get<ApiResponse<ShortageAlert[]>>(
      API_ENDPOINTS.OWNER.SHORTAGES
    );
    return response.data;
  },

  async getConflicts(): Promise<ApiResponse<ConflictAlert[]>> {
    assertBackendMode('ownerService.getConflicts');
    const response = await apiClient.get<ApiResponse<ConflictAlert[]>>(
      API_ENDPOINTS.OWNER.CONFLICTS
    );
    return response.data;
  },

  async getBreakdowns(): Promise<ApiResponse<BreakdownReport[]>> {
    assertBackendMode('ownerService.getBreakdowns');
    const response = await apiClient.get<ApiResponse<BreakdownReport[]>>(
      API_ENDPOINTS.OWNER.BREAKDOWNS
    );
    return response.data;
  },

  async createMaintenanceTask(
    payload: Partial<MaintenanceTask>
  ): Promise<ApiResponse<MaintenanceTask>> {
    assertBackendMode('ownerService.createMaintenanceTask');
    const response = await apiClient.post<ApiResponse<MaintenanceTask>>(
      API_ENDPOINTS.OWNER.MAINTENANCE,
      payload
    );
    return response.data;
  },

  async getAnalytics(): Promise<ApiResponse<OwnerAnalyticsResponse>> {
    assertBackendMode('ownerService.getAnalytics');
    const response = await apiClient.get<ApiResponse<OwnerAnalyticsResponse>>(
      API_ENDPOINTS.OWNER.ANALYTICS
    );
    return response.data;
  },
};
