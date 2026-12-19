import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StatusBadge } from '@/components/common/StatusBadge';
import { NotificationPanel } from '@/components/layout/NotificationPanel';
import { AppDataProvider, AuthProvider, ToastProvider } from '@/context';
import { BookingFormPage } from '@/pages/farmer/BookingFormPage';
import { JobExecutionPage } from '@/pages/operator/JobExecutionPage';
import { OwnerBillingPage } from '@/pages/owner/OwnerBillingPage';
import { OwnerApprovalPage } from '@/pages/admin/OwnerApprovalPage';
import {
  adminService,
  authService,
  bookingService,
  equipmentService,
  farmerService,
  operatorService,
  paymentService,
  writeStoredSessionTokens,
} from '@/services';
import type { UserRole } from '@/types';

vi.mock('@/utils/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/constants')>();
  return {
    ...actual,
    USE_MOCK_DATA: false,
  };
});

function seedLiveUser(role: UserRole) {
  const user = {
    id: `${role.toLowerCase()}-1`,
    fullName: `Test ${role}`,
    email: `${role.toLowerCase()}@example.com`,
    phone: '+919876543210',
    role,
    status: 'ACTIVE' as const,
    createdAt: '2026-12-19T00:00:00Z',
  };
  writeStoredSessionTokens(
    {
      user,
      token: 'jwt-token',
      accessToken: 'jwt-token',
      refreshToken: 'refresh-token',
      expiresAt: '2026-12-20T00:00:00Z',
      refreshExpiresAt: '2026-12-26T00:00:00Z',
      isMockSession: false,
    },
    true
  );
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    success: true,
    message: 'OK',
    data: user,
  });
}

function renderWithApp(ui: React.ReactElement) {
  return render(
    <ToastProvider>
      <AppDataProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </AppDataProvider>
    </ToastProvider>
  );
}

describe('Workflows, Enum Badges & Unsupported Feature States', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders aligned backend enum statuses and unknown values safely in StatusBadge', () => {
    render(
      <div>
        <StatusBadge status="ASSIGNED" />
        <StatusBadge status="PARTIALLY_PAID" />
        <StatusBadge status="CLOSED" />
        <StatusBadge status="FUTURE_UNKNOWN_STATE" />
      </div>
    );

    expect(screen.getByText('Assigned')).toBeInTheDocument();
    expect(screen.getByText('Partially Paid')).toBeInTheDocument();
    expect(screen.getByText('Closed')).toBeInTheDocument();
    expect(screen.getByText('Future Unknown State')).toBeInTheDocument();
  });

  it('displays explicit unavailable state when NotificationPanel live API is unconfigured', () => {
    render(
      <NotificationPanel
        notifications={[]}
        unavailable={true}
        onMarkAsRead={vi.fn()}
        onMarkAllAsRead={vi.fn()}
      />
    );

    expect(screen.getByText(/Notification feed unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/GET \/api\/notifications/i)).toBeInTheDocument();
  });

  it('executes Farmer booking submission with UTC Instant payload', async () => {
    seedLiveUser('FARMER');

    vi.spyOn(equipmentService, 'getEquipment').mockResolvedValue({
      success: true,
      message: 'OK',
      data: {
        items: [
          {
            id: 'eq-1',
            ownerBusinessId: 'biz-1',
            ownerBusinessName: 'GreenField Rentals',
            name: '55 HP Tractor',
            category: 'TRACTOR',
            categoryDisplayName: 'Tractor',
            model: 'T-550',
            rentalPrice: 950,
            pricingUnit: 'PER_HOUR',
            rentalPricePerHour: 950,
            location: 'Anand Zone',
            quantityTotal: 2,
            quantityAvailable: 2,
            availability: 'AVAILABLE',
            maintenanceStatus: 'EXCELLENT',
            active: true,
            gpsConfigured: false,
            locationMode: 'TEXT_ONLY',
            createdAt: '2026-12-01T00:00:00Z',
            updatedAt: '2026-12-01T00:00:00Z',
          },
        ],
        total: 1,
        page: 0,
        pageSize: 50,
        totalPages: 1,
      },
    });
    vi.spyOn(farmerService, 'getFields').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [
        {
          id: 'fld-1',
          farmerId: 'farmer-1',
          fieldName: 'North Plot',
          village: 'Boriavi',
          district: 'Anand',
          landArea: 4,
          active: true,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
    });
    vi.spyOn(equipmentService, 'checkAvailability').mockResolvedValue({
      success: true,
      message: 'OK',
      data: {
        equipmentId: 'eq-1',
        equipmentStatus: 'AVAILABLE',
        totalUnits: 2,
        occupiedUnits: 0,
        availableUnits: 2,
        occupiedUnitNumbers: [],
        availableUnitNumbers: [1, 2],
        bookable: true,
        reservationGuarantee: false,
        gpsConfigured: false,
        distanceStatus: 'UNAVAILABLE_NO_GPS_CONFIGURED',
        note: 'Text-only availability',
      },
    });
    const createSpy = vi.spyOn(bookingService, 'createBooking').mockResolvedValue({
      success: true,
      message: 'Booking submitted as PENDING.',
      data: {
        id: 'bk-1',
        bookingReference: 'BK-001',
        bookingType: 'INDIVIDUAL',
        farmerId: 'farmer-1',
        farmerName: 'Test FARMER',
        farmerPhone: '+919876543210',
        ownerBusinessId: 'biz-1',
        ownerBusinessName: 'GreenField Rentals',
        equipmentId: 'eq-1',
        equipmentName: '55 HP Tractor',
        equipmentCategory: 'TRACTOR',
        fieldLocation: 'North Plot — Boriavi',
        startDateTime: '2026-12-22T08:00:00Z',
        endDateTime: '2026-12-22T12:00:00Z',
        durationHours: 4,
        landArea: 4,
        estimatedCost: 3800,
        status: 'PENDING',
        shortageAlertRecorded: false,
        statusHistory: [],
        createdAt: '2026-12-19T00:00:00Z',
        updatedAt: '2026-12-19T00:00:00Z',
      },
    });

    renderWithApp(<BookingFormPage />);

    await waitFor(() => {
      expect(screen.getByText(/Submit Booking Request/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Booking Request/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          equipmentId: 'eq-1',
          fieldId: 'fld-1',
          landArea: 4,
          areaUnit: 'ACRE',
        })
      );
    });
  });

  it('starts an ASSIGNED job on Operator JobExecutionPage via PATCH /operator/jobs/{id}/start', async () => {
    seedLiveUser('OPERATOR');

    vi.spyOn(operatorService, 'getAssignedJobs').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [
        {
          id: 'job-1',
          bookingId: 'bk-1',
          bookingReference: 'BK-001',
          ownerBusinessId: 'biz-1',
          operatorId: 'op-1',
          operatorName: 'Test OPERATOR',
          farmerId: 'farmer-1',
          farmerName: 'Ramesh Patel',
          farmerPhone: '+919876543210',
          equipmentId: 'eq-1',
          equipmentName: '55 HP Tractor',
          fieldLocation: 'North Plot — Boriavi',
          targetArea: 4,
          areaUnit: 'ACRE',
          scheduledStartDateTime: '2026-12-22T08:00:00Z',
          scheduledEndDateTime: '2026-12-22T12:00:00Z',
          progressPercent: 0,
          status: 'ASSIGNED',
          assignedAt: '2026-12-19T00:00:00Z',
          createdAt: '2026-12-19T00:00:00Z',
          updatedAt: '2026-12-19T00:00:00Z',
        },
      ],
    });
    const startSpy = vi.spyOn(operatorService, 'startJob').mockResolvedValue({
      success: true,
      message: 'Job started',
      data: {
        id: 'job-1',
        bookingId: 'bk-1',
        bookingReference: 'BK-001',
        ownerBusinessId: 'biz-1',
        operatorId: 'op-1',
        operatorName: 'Test OPERATOR',
        farmerId: 'farmer-1',
        farmerName: 'Ramesh Patel',
        farmerPhone: '+919876543210',
        equipmentId: 'eq-1',
        equipmentName: '55 HP Tractor',
        fieldLocation: 'North Plot — Boriavi',
        targetArea: 4,
        areaUnit: 'ACRE',
        scheduledStartDateTime: '2026-12-22T08:00:00Z',
        scheduledEndDateTime: '2026-12-22T12:00:00Z',
        progressPercent: 0,
        status: 'IN_PROGRESS',
        assignedAt: '2026-12-19T00:00:00Z',
        startedAt: '2026-12-19T01:00:00Z',
        createdAt: '2026-12-19T00:00:00Z',
        updatedAt: '2026-12-19T01:00:00Z',
      },
    });

    renderWithApp(<JobExecutionPage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Job/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Job/i }));

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith('job-1');
    });
  });

  it('shows tracking-only disclosure on OwnerBillingPage in live mode', async () => {
    seedLiveUser('OWNER');
    vi.spyOn(paymentService, 'getOwnerInvoices').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
    });
    vi.spyOn(paymentService, 'getOwnerPayments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
    });
    vi.spyOn(paymentService, 'getOwnerCreditRecords').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
    });
    vi.spyOn(bookingService, 'getOwnerBookings').mockResolvedValue({
      success: true,
      message: 'OK',
      data: { items: [], total: 0, page: 0, pageSize: 50, totalPages: 1 },
    });

    renderWithApp(<OwnerBillingPage />);

    await waitFor(() => {
      expect(screen.getByText(/TRACKING_ONLY_NO_GATEWAY/i)).toBeInTheDocument();
    });
  });

  it('approves pending owner using ownerProfileId on OwnerApprovalPage', async () => {
    seedLiveUser('ADMIN');

    vi.spyOn(adminService, 'getOwnerApprovals').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [
        {
          ownerProfileId: 'owner-prof-99',
          userId: 'usr-99',
          applicantName: 'Vikram Singh',
          email: 'vikram@example.com',
          phone: '+919876543211',
          userStatus: 'PENDING_APPROVAL',
          businessName: 'GreenField Rentals',
          businessAddress: 'Anand Yard',
          serviceArea: 'Anand',
          fleetSizeEstimate: 3,
          status: 'PENDING',
          submittedAt: '2026-12-19T00:00:00Z',
        },
      ],
    });
    const approveSpy = vi.spyOn(adminService, 'approveOwner').mockResolvedValue({
      success: true,
      message: 'Owner approved',
      data: {
        ownerProfileId: 'owner-prof-99',
        userId: 'usr-99',
        applicantName: 'Vikram Singh',
        email: 'vikram@example.com',
        phone: '+919876543211',
        userStatus: 'ACTIVE',
        businessName: 'GreenField Rentals',
        businessAddress: 'Anand Yard',
        serviceArea: 'Anand',
        fleetSizeEstimate: 3,
        status: 'APPROVED',
        submittedAt: '2026-12-19T00:00:00Z',
      },
    });

    renderWithApp(<OwnerApprovalPage />);

    await waitFor(() => {
      expect(screen.getByText('GreenField Rentals')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /approve/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm approval/i }));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith('owner-prof-99', undefined);
    });
  });
});
