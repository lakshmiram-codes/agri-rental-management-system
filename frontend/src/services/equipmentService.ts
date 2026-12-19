import type { ApiResponse, Equipment, EquipmentFilters } from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/** Placeholder Equipment API service — pending Spring Boot endpoint confirmation. */
export const equipmentService = {
  async getEquipment(
    filters?: Partial<EquipmentFilters>
  ): Promise<ApiResponse<Equipment[]>> {
    assertBackendMode('equipmentService.getEquipment');
    const response = await apiClient.get<ApiResponse<Equipment[]>>(
      API_ENDPOINTS.EQUIPMENT.BASE,
      { params: filters }
    );
    return response.data;
  },

  async getEquipmentById(equipmentId: string): Promise<ApiResponse<Equipment>> {
    assertBackendMode('equipmentService.getEquipmentById');
    const response = await apiClient.get<ApiResponse<Equipment>>(
      API_ENDPOINTS.EQUIPMENT.BY_ID(equipmentId)
    );
    return response.data;
  },

  async createEquipment(payload: Partial<Equipment>): Promise<ApiResponse<Equipment>> {
    assertBackendMode('equipmentService.createEquipment');
    const response = await apiClient.post<ApiResponse<Equipment>>(
      API_ENDPOINTS.EQUIPMENT.BASE,
      payload
    );
    return response.data;
  },

  async updateEquipment(
    equipmentId: string,
    payload: Partial<Equipment>
  ): Promise<ApiResponse<Equipment>> {
    assertBackendMode('equipmentService.updateEquipment');
    const response = await apiClient.put<ApiResponse<Equipment>>(
      API_ENDPOINTS.EQUIPMENT.BY_ID(equipmentId),
      payload
    );
    return response.data;
  },

  async deleteEquipment(equipmentId: string): Promise<ApiResponse<null>> {
    assertBackendMode('equipmentService.deleteEquipment');
    const response = await apiClient.delete<ApiResponse<null>>(
      API_ENDPOINTS.EQUIPMENT.BY_ID(equipmentId)
    );
    return response.data;
  },
};
