import type { ApiResponse, Booking, GroupBooking } from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/** Placeholder Booking API service — pending Spring Boot endpoint confirmation. */
export const bookingService = {
  async getBookings(): Promise<ApiResponse<Booking[]>> {
    assertBackendMode('bookingService.getBookings');
    const response = await apiClient.get<ApiResponse<Booking[]>>(
      API_ENDPOINTS.BOOKINGS.BASE
    );
    return response.data;
  },

  async getBookingById(bookingId: string): Promise<ApiResponse<Booking>> {
    assertBackendMode('bookingService.getBookingById');
    const response = await apiClient.get<ApiResponse<Booking>>(
      API_ENDPOINTS.BOOKINGS.BY_ID(bookingId)
    );
    return response.data;
  },

  async createBooking(payload: Partial<Booking>): Promise<ApiResponse<Booking>> {
    assertBackendMode('bookingService.createBooking');
    const response = await apiClient.post<ApiResponse<Booking>>(
      API_ENDPOINTS.BOOKINGS.BASE,
      payload
    );
    return response.data;
  },

  async createGroupBooking(
    payload: Partial<GroupBooking>
  ): Promise<ApiResponse<GroupBooking>> {
    assertBackendMode('bookingService.createGroupBooking');
    const response = await apiClient.post<ApiResponse<GroupBooking>>(
      API_ENDPOINTS.BOOKINGS.GROUP,
      payload
    );
    return response.data;
  },

  async approveBooking(bookingId: string): Promise<ApiResponse<Booking>> {
    assertBackendMode('bookingService.approveBooking');
    const response = await apiClient.post<ApiResponse<Booking>>(
      API_ENDPOINTS.BOOKINGS.APPROVE(bookingId)
    );
    return response.data;
  },

  async rejectBooking(
    bookingId: string,
    reason: string
  ): Promise<ApiResponse<Booking>> {
    assertBackendMode('bookingService.rejectBooking');
    const response = await apiClient.post<ApiResponse<Booking>>(
      API_ENDPOINTS.BOOKINGS.REJECT(bookingId),
      { reason }
    );
    return response.data;
  },

  async assignOperator(
    bookingId: string,
    operatorId: string
  ): Promise<ApiResponse<Booking>> {
    assertBackendMode('bookingService.assignOperator');
    const response = await apiClient.post<ApiResponse<Booking>>(
      API_ENDPOINTS.BOOKINGS.ASSIGN(bookingId),
      { operatorId }
    );
    return response.data;
  },
};
