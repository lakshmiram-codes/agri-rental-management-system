import type {
  ApiResponse,
  BackendEquipmentResponse,
  EquipmentAvailabilityResponse,
  EquipmentCategoryResponse,
  EquipmentRequest,
  PaginatedResponse,
  UpdateEquipmentAvailabilityRequest,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

export interface MarketplaceEquipmentQuery {
  search?: string;
  category?: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: string;
  sortBy?: 'name' | 'price_asc' | 'price_desc' | 'newest';
  page?: number;
  size?: number;
}

/**
 * Equipment API service aligned with EquipmentController (/api/equipment)
 * and OwnerEquipmentController (/api/owner/equipment).
 */
export const equipmentService = {
  async getEquipment(
    filters?: MarketplaceEquipmentQuery
  ): Promise<ApiResponse<PaginatedResponse<BackendEquipmentResponse>>> {
    assertBackendMode('equipmentService.getEquipment');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<BackendEquipmentResponse>>
    >(API_ENDPOINTS.EQUIPMENT.BASE, { params: filters });
    return response.data;
  },

  async getCategories(): Promise<ApiResponse<EquipmentCategoryResponse[]>> {
    assertBackendMode('equipmentService.getCategories');
    const response = await apiClient.get<ApiResponse<EquipmentCategoryResponse[]>>(
      API_ENDPOINTS.EQUIPMENT.CATEGORIES
    );
    return response.data;
  },

  async getEquipmentById(
    equipmentId: string
  ): Promise<ApiResponse<BackendEquipmentResponse>> {
    assertBackendMode('equipmentService.getEquipmentById');
    const response = await apiClient.get<ApiResponse<BackendEquipmentResponse>>(
      API_ENDPOINTS.EQUIPMENT.BY_ID(equipmentId)
    );
    return response.data;
  },

  async checkAvailability(
    equipmentId: string,
    params?: { startDateTime?: string; endDateTime?: string }
  ): Promise<ApiResponse<EquipmentAvailabilityResponse>> {
    assertBackendMode('equipmentService.checkAvailability');
    const response = await apiClient.get<ApiResponse<EquipmentAvailabilityResponse>>(
      API_ENDPOINTS.EQUIPMENT.AVAILABILITY(equipmentId),
      { params }
    );
    return response.data;
  },

  async getOwnerEquipment(): Promise<ApiResponse<BackendEquipmentResponse[]>> {
    assertBackendMode('equipmentService.getOwnerEquipment');
    const response = await apiClient.get<ApiResponse<BackendEquipmentResponse[]>>(
      API_ENDPOINTS.OWNER.EQUIPMENT
    );
    return response.data;
  },

  async createEquipment(
    payload: EquipmentRequest
  ): Promise<ApiResponse<BackendEquipmentResponse>> {
    assertBackendMode('equipmentService.createEquipment');
    const response = await apiClient.post<ApiResponse<BackendEquipmentResponse>>(
      API_ENDPOINTS.OWNER.EQUIPMENT,
      payload
    );
    return response.data;
  },

  async updateEquipment(
    equipmentId: string,
    payload: EquipmentRequest
  ): Promise<ApiResponse<BackendEquipmentResponse>> {
    assertBackendMode('equipmentService.updateEquipment');
    const response = await apiClient.put<ApiResponse<BackendEquipmentResponse>>(
      API_ENDPOINTS.OWNER.EQUIPMENT_BY_ID(equipmentId),
      payload
    );
    return response.data;
  },

  async updateAvailability(
    equipmentId: string,
    payload: UpdateEquipmentAvailabilityRequest
  ): Promise<ApiResponse<BackendEquipmentResponse>> {
    assertBackendMode('equipmentService.updateAvailability');
    const response = await apiClient.patch<ApiResponse<BackendEquipmentResponse>>(
      API_ENDPOINTS.OWNER.EQUIPMENT_AVAILABILITY(equipmentId),
      payload
    );
    return response.data;
  },

  async deleteEquipment(equipmentId: string): Promise<ApiResponse<null>> {
    assertBackendMode('equipmentService.deleteEquipment');
    const response = await apiClient.delete<ApiResponse<null>>(
      API_ENDPOINTS.OWNER.EQUIPMENT_BY_ID(equipmentId)
    );
    return response.data;
  },
};
