import type {
  ApiResponse,
  BackendInvoiceResponse,
  BackendPaymentResponse,
  CreateInvoiceRequest,
  CreditRecordResponse,
  RecordPaymentRequest,
} from '@/types';
import { apiClient, assertBackendMode } from './apiClient';
import { API_ENDPOINTS } from './endpoints';

/**
 * Billing, Invoice & Payment API service aligned with BillingController.
 * Manual tracking only (TRACKING_ONLY_NO_GATEWAY). No online payment gateway exists.
 */
export const paymentService = {
  async getOwnerInvoices(): Promise<ApiResponse<BackendInvoiceResponse[]>> {
    assertBackendMode('paymentService.getOwnerInvoices');
    const response = await apiClient.get<ApiResponse<BackendInvoiceResponse[]>>(
      API_ENDPOINTS.OWNER.INVOICES
    );
    return response.data;
  },

  async getOwnerPayments(): Promise<ApiResponse<BackendPaymentResponse[]>> {
    assertBackendMode('paymentService.getOwnerPayments');
    const response = await apiClient.get<ApiResponse<BackendPaymentResponse[]>>(
      API_ENDPOINTS.OWNER.PAYMENTS
    );
    return response.data;
  },

  async getOwnerCreditRecords(): Promise<ApiResponse<CreditRecordResponse[]>> {
    assertBackendMode('paymentService.getOwnerCreditRecords');
    const response = await apiClient.get<ApiResponse<CreditRecordResponse[]>>(
      API_ENDPOINTS.OWNER.CREDIT_RECORDS
    );
    return response.data;
  },

  async createInvoice(
    payload: CreateInvoiceRequest
  ): Promise<ApiResponse<BackendInvoiceResponse>> {
    assertBackendMode('paymentService.createInvoice');
    const response = await apiClient.post<ApiResponse<BackendInvoiceResponse>>(
      API_ENDPOINTS.PAYMENTS.CREATE_INVOICE,
      payload
    );
    return response.data;
  },

  async getInvoiceById(
    invoiceId: string
  ): Promise<ApiResponse<BackendInvoiceResponse>> {
    assertBackendMode('paymentService.getInvoiceById');
    const response = await apiClient.get<ApiResponse<BackendInvoiceResponse>>(
      API_ENDPOINTS.PAYMENTS.INVOICE_BY_ID(invoiceId)
    );
    return response.data;
  },

  async recordPayment(
    payload: RecordPaymentRequest
  ): Promise<ApiResponse<BackendPaymentResponse>> {
    assertBackendMode('paymentService.recordPayment');
    const response = await apiClient.post<ApiResponse<BackendPaymentResponse>>(
      API_ENDPOINTS.PAYMENTS.RECORD,
      payload
    );
    return response.data;
  },

  async getPaymentById(
    paymentId: string
  ): Promise<ApiResponse<BackendPaymentResponse>> {
    assertBackendMode('paymentService.getPaymentById');
    const response = await apiClient.get<ApiResponse<BackendPaymentResponse>>(
      API_ENDPOINTS.PAYMENTS.BY_ID(paymentId)
    );
    return response.data;
  },
};
