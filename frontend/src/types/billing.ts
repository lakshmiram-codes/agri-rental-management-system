export type PaymentStatus =
  | 'PAID'
  | 'PENDING'
  | 'PARTIAL'
  | 'PARTIALLY_PAID'
  | 'FAILED'
  | 'OVERDUE'
  | 'REFUNDED';

export type PaymentMethod = 'UPI' | 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'CREDIT';

export type InvoiceStatus = 'ISSUED' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED';

export interface Payment {
  id: string;
  invoiceId: string;
  bookingId: string;
  farmerId: string;
  farmerName: string;
  ownerId: string;
  ownerBusinessName: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  referenceNumber?: string;
  paidAt?: string;
  recordedBy?: string;
  notes?: string;
  createdAt: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  amount: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  farmerId: string;
  farmerName: string;
  ownerId: string;
  ownerBusinessName: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: InvoiceStatus;
  lineItems: InvoiceLineItem[];
  notes?: string;
}

export interface MonthlyMetricPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

