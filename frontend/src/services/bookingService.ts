import type {
  AddGroupMemberRequest,
  ApiResponse,
  BackendBookingResponse,
  BackendGroupBookingResponse,
  BackendJobResponse,
  BookingStatus,
  CreateBookingRequest,
  CreateGroupBookingRequest,
  PaginatedResponse,
  RejectBookingRequest,
  ScheduleBookingRequest,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

export interface BookingListQuery {
  status?: BookingStatus;
  page?: number;
  size?: number;
}

/**
 * Booking & Group Booking API service aligned with BookingController,
 * OwnerBookingController, and GroupBookingController.
 */
export const bookingService = {
  async getBookings(
    params?: BookingListQuery
  ): Promise<ApiResponse<PaginatedResponse<BackendBookingResponse>>> {
    assertBackendMode('bookingService.getBookings');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<BackendBookingResponse>>
    >(API_ENDPOINTS.BOOKINGS.BASE, { params });
    return response.data;
  },

  async getOwnerBookings(
    params?: BookingListQuery
  ): Promise<ApiResponse<PaginatedResponse<BackendBookingResponse>>> {
    assertBackendMode('bookingService.getOwnerBookings');
    const response = await apiClient.get<
      ApiResponse<PaginatedResponse<BackendBookingResponse>>
    >(API_ENDPOINTS.OWNER.BOOKINGS, { params });
    return response.data;
  },

  async getBookingById(
    bookingId: string
  ): Promise<ApiResponse<BackendBookingResponse>> {
    assertBackendMode('bookingService.getBookingById');
    const response = await apiClient.get<ApiResponse<BackendBookingResponse>>(
      API_ENDPOINTS.BOOKINGS.BY_ID(bookingId)
    );
    return response.data;
  },

  async createBooking(
    payload: CreateBookingRequest
  ): Promise<ApiResponse<BackendBookingResponse>> {
    assertBackendMode('bookingService.createBooking');
    const response = await apiClient.post<ApiResponse<BackendBookingResponse>>(
      API_ENDPOINTS.BOOKINGS.BASE,
      payload
    );
    return response.data;
  },

  async cancelBooking(
    bookingId: string
  ): Promise<ApiResponse<BackendBookingResponse>> {
    assertBackendMode('bookingService.cancelBooking');
    const response = await apiClient.patch<ApiResponse<BackendBookingResponse>>(
      API_ENDPOINTS.BOOKINGS.CANCEL(bookingId)
    );
    return response.data;
  },

  async getGroupBookings(): Promise<ApiResponse<BackendGroupBookingResponse[]>> {
    assertBackendMode('bookingService.getGroupBookings');
    const response = await apiClient.get<ApiResponse<BackendGroupBookingResponse[]>>(
      API_ENDPOINTS.GROUP_BOOKINGS.BASE
    );
    return response.data;
  },

  async getGroupBookingById(
    groupId: string
  ): Promise<ApiResponse<BackendGroupBookingResponse>> {
    assertBackendMode('bookingService.getGroupBookingById');
    const response = await apiClient.get<ApiResponse<BackendGroupBookingResponse>>(
      API_ENDPOINTS.GROUP_BOOKINGS.BY_ID(groupId)
    );
    return response.data;
  },

  async createGroupBooking(
    payload: CreateGroupBookingRequest
  ): Promise<ApiResponse<BackendGroupBookingResponse>> {
    assertBackendMode('bookingService.createGroupBooking');
    const response = await apiClient.post<ApiResponse<BackendGroupBookingResponse>>(
      API_ENDPOINTS.GROUP_BOOKINGS.BASE,
      payload
    );
    return response.data;
  },

  async addGroupMember(
    groupId: string,
    payload: AddGroupMemberRequest
  ): Promise<ApiResponse<BackendGroupBookingResponse>> {
    assertBackendMode('bookingService.addGroupMember');
    const response = await apiClient.post<ApiResponse<BackendGroupBookingResponse>>(
      API_ENDPOINTS.GROUP_BOOKINGS.MEMBERS(groupId),
      payload
    );
    return response.data;
  },

  async removeGroupMember(
    groupId: string,
    memberId: string
  ): Promise<ApiResponse<BackendGroupBookingResponse>> {
    assertBackendMode('bookingService.removeGroupMember');
    const response = await apiClient.delete<ApiResponse<BackendGroupBookingResponse>>(
      API_ENDPOINTS.GROUP_BOOKINGS.MEMBER_BY_ID(groupId, memberId)
    );
    return response.data;
  },

  async approveBooking(
    bookingId: string
  ): Promise<ApiResponse<BackendBookingResponse>> {
    assertBackendMode('bookingService.approveBooking');
    const response = await apiClient.patch<ApiResponse<BackendBookingResponse>>(
      API_ENDPOINTS.OWNER.BOOKING_APPROVE(bookingId)
    );
    return response.data;
  },

  async rejectBooking(
    bookingId: string,
    payload: RejectBookingRequest
  ): Promise<ApiResponse<BackendBookingResponse>> {
    assertBackendMode('bookingService.rejectBooking');
    const response = await apiClient.patch<ApiResponse<BackendBookingResponse>>(
      API_ENDPOINTS.OWNER.BOOKING_REJECT(bookingId),
      payload
    );
    return response.data;
  },

  async scheduleBooking(
    bookingId: string,
    payload?: ScheduleBookingRequest
  ): Promise<ApiResponse<BackendBookingResponse>> {
    assertBackendMode('bookingService.scheduleBooking');
    const response = await apiClient.patch<ApiResponse<BackendBookingResponse>>(
      API_ENDPOINTS.OWNER.BOOKING_SCHEDULE(bookingId),
      payload ?? {}
    );
    return response.data;
  },

  async assignOperator(
    bookingId: string,
    operatorId: string
  ): Promise<ApiResponse<BackendJobResponse>> {
    assertBackendMode('bookingService.assignOperator');
    const response = await apiClient.post<ApiResponse<BackendJobResponse>>(
      API_ENDPOINTS.OWNER.ASSIGN_OPERATOR_TO_BOOKING(bookingId),
      { operatorId }
    );
    return response.data;
  },
};
