import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API_ENDPOINTS,
  adminService,
  apiClient,
  bookingService,
  equipmentService,
  farmerService,
  operatorService,
  ownerService,
  paymentService,
} from '@/services';

vi.mock('@/utils/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/constants')>();
  return {
    ...actual,
    USE_MOCK_DATA: false,
  };
});

describe('API Contract Reconciliation & Service Methods', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('matches all reconciled controller endpoint paths', () => {
    expect(API_ENDPOINTS.OPERATOR.JOBS).toBe('/operator/jobs');
    expect(API_ENDPOINTS.OPERATOR.START_JOB('j1')).toBe('/operator/jobs/j1/start');
    expect(API_ENDPOINTS.OPERATOR.MAINTENANCE).toBe('/operator/maintenance-tasks');
    expect(API_ENDPOINTS.OWNER.CONFLICTS).toBe('/owner/booking-conflicts');
    expect(API_ENDPOINTS.OWNER.MAINTENANCE).toBe('/owner/maintenance-tasks');
    expect(API_ENDPOINTS.OWNER.BOOKING_APPROVE('b1')).toBe('/owner/bookings/b1/approve');
    expect(API_ENDPOINTS.GROUP_BOOKINGS.BASE).toBe('/group-bookings');
    expect(API_ENDPOINTS.BOOKINGS.VERIFY('b1')).toBe('/bookings/b1/verify');
    expect(API_ENDPOINTS.ADMIN.OWNER_APPROVE('o1')).toBe('/admin/owner-approvals/o1/approve');
    expect(API_ENDPOINTS.ADMIN.OWNER_REJECT('o1')).toBe('/admin/owner-approvals/o1/reject');
    expect(API_ENDPOINTS.ADMIN.MONITORING).toBe('/admin/platform-monitoring');
    expect(API_ENDPOINTS.PAYMENTS.RECORD).toBe('/payments/record');
  });

  it('uses exact HTTP methods and payloads across role services', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { success: true, data: {} } });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { success: true, data: {} } });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: { success: true, data: {} } });

    await equipmentService.getCategories();
    expect(getSpy).toHaveBeenCalledWith('/equipment/categories');

    await farmerService.verifyWork('bk-1', { notes: 'Good work' });
    expect(postSpy).toHaveBeenCalledWith('/bookings/bk-1/verify', { notes: 'Good work' });

    await operatorService.startJob('job-1');
    expect(patchSpy).toHaveBeenCalledWith('/operator/jobs/job-1/start');

    await bookingService.approveBooking('bk-2');
    expect(patchSpy).toHaveBeenCalledWith('/owner/bookings/bk-2/approve');

    await ownerService.assignOperatorToBooking('bk-2', 'op-1');
    expect(postSpy).toHaveBeenCalledWith('/owner/bookings/bk-2/assign-operator', {
      operatorId: 'op-1',
    });

    await paymentService.recordPayment({
      invoiceId: 'inv-1',
      amount: 1200,
      method: 'UPI',
    });
    expect(postSpy).toHaveBeenCalledWith('/payments/record', {
      invoiceId: 'inv-1',
      amount: 1200,
      method: 'UPI',
    });

    await adminService.approveOwner('owner-prof-1', 'Verified GST');
    expect(patchSpy).toHaveBeenCalledWith('/admin/owner-approvals/owner-prof-1/approve', {
      reviewNotes: 'Verified GST',
    });
  });
});
