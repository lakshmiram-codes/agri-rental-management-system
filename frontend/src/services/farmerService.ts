import type { AgriculturalField, ApiResponse, Farmer, Job } from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/** Placeholder Farmer API service — pending Spring Boot endpoint confirmation. */
export const farmerService = {
  async getProfile(): Promise<ApiResponse<Farmer>> {
    assertBackendMode('farmerService.getProfile');
    const response = await apiClient.get<ApiResponse<Farmer>>(API_ENDPOINTS.FARMER.PROFILE);
    return response.data;
  },

  async updateProfile(payload: Partial<Farmer>): Promise<ApiResponse<Farmer>> {
    assertBackendMode('farmerService.updateProfile');
    const response = await apiClient.put<ApiResponse<Farmer>>(
      API_ENDPOINTS.FARMER.PROFILE,
      payload
    );
    return response.data;
  },

  async getFields(): Promise<ApiResponse<AgriculturalField[]>> {
    assertBackendMode('farmerService.getFields');
    const response = await apiClient.get<ApiResponse<AgriculturalField[]>>(
      API_ENDPOINTS.FARMER.FIELDS
    );
    return response.data;
  },

  async addField(
    payload: Omit<AgriculturalField, 'id' | 'farmerId'>
  ): Promise<ApiResponse<AgriculturalField>> {
    assertBackendMode('farmerService.addField');
    const response = await apiClient.post<ApiResponse<AgriculturalField>>(
      API_ENDPOINTS.FARMER.FIELDS,
      payload
    );
    return response.data;
  },

  async updateField(
    fieldId: string,
    payload: Partial<AgriculturalField>
  ): Promise<ApiResponse<AgriculturalField>> {
    assertBackendMode('farmerService.updateField');
    const response = await apiClient.put<ApiResponse<AgriculturalField>>(
      API_ENDPOINTS.FARMER.FIELD_BY_ID(fieldId),
      payload
    );
    return response.data;
  },

  async deleteField(fieldId: string): Promise<ApiResponse<null>> {
    assertBackendMode('farmerService.deleteField');
    const response = await apiClient.delete<ApiResponse<null>>(
      API_ENDPOINTS.FARMER.FIELD_BY_ID(fieldId)
    );
    return response.data;
  },

  async verifyOrDisputeJob(
    jobId: string,
    payload: { action: 'VERIFY' | 'DISPUTE'; notes?: string }
  ): Promise<ApiResponse<Job>> {
    assertBackendMode('farmerService.verifyOrDisputeJob');
    const response = await apiClient.post<ApiResponse<Job>>(
      API_ENDPOINTS.FARMER.WORK_VERIFICATION(jobId),
      payload
    );
    return response.data;
  },
};
