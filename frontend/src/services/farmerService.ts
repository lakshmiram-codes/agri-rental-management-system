import type {
  ApiResponse,
  FarmerBookingSummaryResponse,
  FarmerFieldRequest,
  FarmerFieldResponse,
  FarmerInvoiceSummaryResponse,
  FarmerPaymentSummaryResponse,
  FarmerProfileResponse,
  PaginatedResponse,
  RaiseDisputeRequest,
  UpdateFarmerProfileRequest,
  VerifyWorkRequest,
  WorkDisputeResponse,
  WorkVerificationResponse,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Farmer API service aligned with Spring Boot FarmerController & WorkVerificationController.
 */
export const farmerService = {
  async getProfile(): Promise<ApiResponse<FarmerProfileResponse>> {
    assertBackendMode('farmerService.getProfile');
    const response = await apiClient.get<ApiResponse<FarmerProfileResponse>>(
      API_ENDPOINTS.FARMER.PROFILE
    );
    return response.data;
  },

  async updateProfile(
    payload: UpdateFarmerProfileRequest
  ): Promise<ApiResponse<FarmerProfileResponse>> {
    assertBackendMode('farmerService.updateProfile');
    const response = await apiClient.put<ApiResponse<FarmerProfileResponse>>(
      API_ENDPOINTS.FARMER.PROFILE,
      payload
    );
    return response.data;
  },

  async getFields(): Promise<ApiResponse<FarmerFieldResponse[]>> {
    assertBackendMode('farmerService.getFields');
    const response = await apiClient.get<ApiResponse<FarmerFieldResponse[]>>(
      API_ENDPOINTS.FARMER.FIELDS
    );
    return response.data;
  },

  async getFieldById(fieldId: string): Promise<ApiResponse<FarmerFieldResponse>> {
    assertBackendMode('farmerService.getFieldById');
    const response = await apiClient.get<ApiResponse<FarmerFieldResponse>>(
      API_ENDPOINTS.FARMER.FIELD_BY_ID(fieldId)
    );
    return response.data;
  },

  async addField(
    payload: FarmerFieldRequest
  ): Promise<ApiResponse<FarmerFieldResponse>> {
    assertBackendMode('farmerService.addField');
    const response = await apiClient.post<ApiResponse<FarmerFieldResponse>>(
      API_ENDPOINTS.FARMER.FIELDS,
      payload
    );
    return response.data;
  },

  async updateField(
    fieldId: string,
    payload: FarmerFieldRequest
  ): Promise<ApiResponse<FarmerFieldResponse>> {
    assertBackendMode('farmerService.updateField');
    const response = await apiClient.put<ApiResponse<FarmerFieldResponse>>(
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

  async getBookings(
    page = 0,
    size = 10
  ): Promise<ApiResponse<PaginatedResponse<FarmerBookingSummaryResponse>>> {
    assertBackendMode('farmerService.getBookings');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<FarmerBookingSummaryResponse>>
    >(API_ENDPOINTS.FARMER.BOOKINGS, { params: { page, size } });
    return response.data;
  },

  async getInvoices(
    page = 0,
    size = 10
  ): Promise<ApiResponse<PaginatedResponse<FarmerInvoiceSummaryResponse>>> {
    assertBackendMode('farmerService.getInvoices');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<FarmerInvoiceSummaryResponse>>
    >(API_ENDPOINTS.FARMER.INVOICES, { params: { page, size } });
    return response.data;
  },

  async getPayments(
    page = 0,
    size = 10
  ): Promise<ApiResponse<PaginatedResponse<FarmerPaymentSummaryResponse>>> {
    assertBackendMode('farmerService.getPayments');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<FarmerPaymentSummaryResponse>>
    >(API_ENDPOINTS.FARMER.PAYMENTS, { params: { page, size } });
    return response.data;
  },

  async getWorkVerification(
    bookingId: string
  ): Promise<ApiResponse<WorkVerificationResponse>> {
    assertBackendMode('farmerService.getWorkVerification');
    const response = await apiClient.get<ApiResponse<WorkVerificationResponse>>(
      API_ENDPOINTS.BOOKINGS.VERIFICATION(bookingId)
    );
    return response.data;
  },

  async verifyWork(
    bookingId: string,
    payload?: VerifyWorkRequest
  ): Promise<ApiResponse<WorkVerificationResponse>> {
    assertBackendMode('farmerService.verifyWork');
    const response = await apiClient.post<ApiResponse<WorkVerificationResponse>>(
      API_ENDPOINTS.BOOKINGS.VERIFY(bookingId),
      payload ?? {}
    );
    return response.data;
  },

  async raiseDispute(
    bookingId: string,
    payload: RaiseDisputeRequest
  ): Promise<ApiResponse<WorkDisputeResponse>> {
    assertBackendMode('farmerService.raiseDispute');
    const response = await apiClient.post<ApiResponse<WorkDisputeResponse>>(
      API_ENDPOINTS.BOOKINGS.DISPUTES(bookingId),
      payload
    );
    return response.data;
  },

  async listDisputes(
    bookingId: string
  ): Promise<ApiResponse<WorkDisputeResponse[]>> {
    assertBackendMode('farmerService.listDisputes');
    const response = await apiClient.get<ApiResponse<WorkDisputeResponse[]>>(
      API_ENDPOINTS.BOOKINGS.DISPUTES(bookingId)
    );
    return response.data;
  },
};
