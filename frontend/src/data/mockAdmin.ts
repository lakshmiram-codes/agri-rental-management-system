import type { AuditLog, PlatformSettings } from '@/types';

/**
 * SAMPLE DATA ONLY — NOT REAL AUDIT LOGS OR LIVE PLATFORM CONFIGURATION.
 * Strictly separated from private vendor financial records.
 */

export const SAMPLE_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'LOG-SMPL-01',
    actorId: 'USR-OWNER-01',
    actorName: 'Vikram Singh (Sample)',
    actorRole: 'OWNER',
    action: 'BOOKING_SCHEDULED',
    targetEntity: 'Booking',
    targetId: 'BK-SMPL-1001',
    details: 'Assigned operator Mahesh Rathod (Sample) to tractor booking.',
    status: 'SUCCESS',
    createdAt: '2026-12-17T10:25:00Z',
  },
  {
    id: 'LOG-SMPL-02',
    actorId: 'USR-OPERATOR-02',
    actorName: 'Dinesh Gohil (Sample)',
    actorRole: 'OPERATOR',
    action: 'BREAKDOWN_REPORTED',
    targetEntity: 'Equipment',
    targetId: 'EQ-SMPL-04',
    details: 'Logged medium-severity valve leak on Boom Power Sprayer 600L (Sample).',
    status: 'WARNING',
    createdAt: '2026-12-18T14:50:00Z',
  },
  {
    id: 'LOG-SMPL-03',
    actorId: 'USR-ADMIN-01',
    actorName: 'Platform Admin (Sample)',
    actorRole: 'ADMIN',
    action: 'OWNER_REQUEST_REJECTED',
    targetEntity: 'OwnerRegistrationRequest',
    targetId: 'REQ-OWNER-SMPL-03',
    details: 'Rejected sample application due to incomplete registration documents.',
    status: 'SUCCESS',
    createdAt: '2026-12-12T16:00:00Z',
  },
  {
    id: 'LOG-SMPL-04',
    actorId: 'USR-FARMER-01',
    actorName: 'Ramesh Patel (Sample)',
    actorRole: 'FARMER',
    action: 'GROUP_BOOKING_CREATED',
    targetEntity: 'GroupBooking',
    targetId: 'GRP-SMPL-01',
    details: 'Created shared harvester group booking request (sample).',
    status: 'SUCCESS',
    createdAt: '2026-12-16T09:30:00Z',
  },
  {
    id: 'LOG-SMPL-05',
    actorId: 'SYSTEM',
    actorName: 'Conflict Checker (Sample)',
    actorRole: 'SYSTEM',
    action: 'CONFLICT_DETECTED',
    targetEntity: 'Booking',
    targetId: 'BK-SMPL-1003',
    details: 'Detected overlapping time slot on Heavy-Duty 55 HP Tractor (Sample).',
    status: 'WARNING',
    createdAt: '2026-12-18T09:42:00Z',
  },
];

export const SAMPLE_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: 'AgriRent (Sample)',
  supportEmail: 'support@agrirent.local',
  supportPhone: '+91-9000000000',
  defaultCurrency: 'INR',
  requireOwnerApproval: true,
  allowGroupBookings: true,
  enableConflictWarnings: true,
  maintenanceMode: false,
  maxBookingDurationHours: 24,
  updatedAt: '2026-12-18T09:00:00Z',
};
