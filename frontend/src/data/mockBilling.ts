import type { Invoice, MonthlyMetricPoint, Payment } from '@/types';

/**
 * SAMPLE DATA ONLY — NO REAL PAYMENTS, INVOICES, OR FINANCIAL RECORDS.
 * Payment actions in local preview mode simulate state updates only.
 */

export const SAMPLE_INVOICES: Invoice[] = [
  {
    id: 'INV-SMPL-501',
    invoiceNumber: 'AGR-SMPL-2026-0501',
    bookingId: 'BK-SMPL-1002',
    farmerId: 'USR-FARMER-01',
    farmerName: 'Ramesh Patel (Sample)',
    ownerId: 'USR-OWNER-01',
    ownerBusinessName: 'GreenField Agro Rentals (Sample)',
    issueDate: '2026-12-18',
    dueDate: '2026-12-28',
    subtotal: 2600,
    taxAmount: 0,
    totalAmount: 2600,
    paidAmount: 0,
    pendingAmount: 2600,
    status: 'ISSUED',
    lineItems: [
      {
        description: '7-Foot Rotary Tiller / Rotavator (Sample) — BK-SMPL-1002',
        quantity: 4,
        unit: 'hr',
        unitPrice: 650,
        amount: 2600,
      },
    ],
    notes: 'Sample invoice — pending farmer verification and payment.',
  },
  {
    id: 'INV-SMPL-502',
    invoiceNumber: 'AGR-SMPL-2026-0502',
    bookingId: 'BK-SMPL-1001',
    farmerId: 'USR-FARMER-01',
    farmerName: 'Ramesh Patel (Sample)',
    ownerId: 'USR-OWNER-01',
    ownerBusinessName: 'GreenField Agro Rentals (Sample)',
    issueDate: '2026-12-17',
    dueDate: '2026-12-25',
    subtotal: 3800,
    taxAmount: 0,
    totalAmount: 3800,
    paidAmount: 0,
    pendingAmount: 3800,
    status: 'ISSUED',
    lineItems: [
      {
        description: 'Heavy-Duty 55 HP Tractor (Sample) — BK-SMPL-1001',
        quantity: 4,
        unit: 'hr',
        unitPrice: 950,
        amount: 3800,
      },
    ],
    notes: 'Sample booking estimate invoice.',
  },
  {
    id: 'INV-SMPL-503',
    invoiceNumber: 'AGR-SMPL-2026-0503',
    bookingId: 'BK-SMPL-1005',
    farmerId: 'USR-FARMER-03',
    farmerName: 'Meena Solanki (Sample)',
    ownerId: 'USR-OWNER-01',
    ownerBusinessName: 'GreenField Agro Rentals (Sample)',
    issueDate: '2026-12-12',
    dueDate: '2026-12-22',
    subtotal: 3500,
    taxAmount: 0,
    totalAmount: 3500,
    paidAmount: 3500,
    pendingAmount: 0,
    status: 'PAID',
    lineItems: [
      {
        description: 'Precision 9-Tyne Seed Drill (Sample) — BK-SMPL-1005',
        quantity: 5,
        unit: 'hr',
        unitPrice: 700,
        amount: 3500,
      },
    ],
    notes: 'Marked paid in sample dataset.',
  },
  {
    id: 'INV-SMPL-504',
    invoiceNumber: 'AGR-SMPL-2026-0504',
    bookingId: 'BK-SMPL-1003',
    farmerId: 'USR-FARMER-02',
    farmerName: 'Suresh Desai (Sample)',
    ownerId: 'USR-OWNER-01',
    ownerBusinessName: 'GreenField Agro Rentals (Sample)',
    issueDate: '2026-12-01',
    dueDate: '2026-12-10',
    subtotal: 4200,
    taxAmount: 0,
    totalAmount: 4200,
    paidAmount: 1500,
    pendingAmount: 2700,
    status: 'PARTIALLY_PAID',
    lineItems: [
      {
        description: 'Heavy-Duty Tractor Field Prep (Sample Credit Balance)',
        quantity: 6,
        unit: 'hr',
        unitPrice: 700,
        amount: 4200,
      },
    ],
    notes: 'Sample partial credit payment record.',
  },
];

export const SAMPLE_PAYMENTS: Payment[] = [
  {
    id: 'PAY-SMPL-901',
    invoiceId: 'INV-SMPL-503',
    bookingId: 'BK-SMPL-1005',
    farmerId: 'USR-FARMER-03',
    farmerName: 'Meena Solanki (Sample)',
    ownerId: 'USR-OWNER-01',
    ownerBusinessName: 'GreenField Agro Rentals (Sample)',
    amount: 3500,
    method: 'UPI',
    status: 'PAID',
    referenceNumber: 'SMPL-REF-000901',
    paidAt: '2026-12-13T11:20:00Z',
    recordedBy: 'Vikram Singh (Sample)',
    notes: 'Sample payment entry (simulated).',
    createdAt: '2026-12-13T11:20:00Z',
  },
  {
    id: 'PAY-SMPL-902',
    invoiceId: 'INV-SMPL-504',
    bookingId: 'BK-SMPL-1003',
    farmerId: 'USR-FARMER-02',
    farmerName: 'Suresh Desai (Sample)',
    ownerId: 'USR-OWNER-01',
    ownerBusinessName: 'GreenField Agro Rentals (Sample)',
    amount: 1500,
    method: 'CASH',
    status: 'PARTIAL',
    referenceNumber: 'SMPL-REF-000902',
    paidAt: '2026-12-05T15:00:00Z',
    recordedBy: 'Vikram Singh (Sample)',
    notes: 'Partial advance recorded in sample dataset.',
    createdAt: '2026-12-05T15:00:00Z',
  },
];

/** Sample monthly series for Owner Analytics charts (clearly labeled sample metrics). */
export const SAMPLE_MONTHLY_REVENUE: MonthlyMetricPoint[] = [
  { label: 'Jul', value: 28000 },
  { label: 'Aug', value: 34500 },
  { label: 'Sep', value: 41000 },
  { label: 'Oct', value: 52000 },
  { label: 'Nov', value: 64000 },
  { label: 'Dec', value: 48500 },
];

export const SAMPLE_MONTHLY_BOOKINGS: MonthlyMetricPoint[] = [
  { label: 'Jul', value: 14 },
  { label: 'Aug', value: 19 },
  { label: 'Sep', value: 22 },
  { label: 'Oct', value: 29 },
  { label: 'Nov', value: 35 },
  { label: 'Dec', value: 26 },
];

export const SAMPLE_EQUIPMENT_USAGE: MonthlyMetricPoint[] = [
  { label: 'Tractor', value: 84 },
  { label: 'Harvester', value: 72 },
  { label: 'Rotavator', value: 65 },
  { label: 'Seed Drill', value: 58 },
  { label: 'Sprayer', value: 42 },
  { label: 'Plough', value: 38 },
];
