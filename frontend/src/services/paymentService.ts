import type { ApiResponse, Invoice, Payment, PaymentMethod } from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Placeholder Payment & Invoice API service — pending Spring Boot confirmation.
 * No real payment gateway or processing is implemented in the frontend.
 */
export const paymentService = {
  async getPayments(): Promise<ApiResponse<Payment[]>> {
    assertBackendMode('paymentService.getPayments');
    const response = await apiClient.get<ApiResponse<Payment[]>>(
      API_ENDPOINTS.PAYMENTS.BASE
    );
    return response.data;
  },

  async recordPayment(payload: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }): Promise<ApiResponse<Payment>> {
    assertBackendMode('paymentService.recordPayment');
    const response = await apiClient.post<ApiResponse<Payment>>(
      API_ENDPOINTS.PAYMENTS.BASE,
      payload
    );
    return response.data;
  },

  async getInvoices(): Promise<ApiResponse<Invoice[]>> {
    assertBackendMode('paymentService.getInvoices');
    const response = await apiClient.get<ApiResponse<Invoice[]>>(
      API_ENDPOINTS.PAYMENTS.INVOICES
    );
    return response.data;
  },

  async getInvoiceById(invoiceId: string): Promise<ApiResponse<Invoice>> {
    assertBackendMode('paymentService.getInvoiceById');
    const response = await apiClient.get<ApiResponse<Invoice>>(
      API_ENDPOINTS.PAYMENTS.INVOICE_BY_ID(invoiceId)
    );
    return response.data;
  },
};
