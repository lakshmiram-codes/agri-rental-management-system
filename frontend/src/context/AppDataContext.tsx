import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  SAMPLE_AUDIT_LOGS,
  SAMPLE_BOOKINGS,
  SAMPLE_BREAKDOWNS,
  SAMPLE_CONFLICT_ALERTS,
  SAMPLE_EQUIPMENT,
  SAMPLE_FARMERS,
  SAMPLE_FIELDS,
  SAMPLE_GROUP_BOOKINGS,
  SAMPLE_INVOICES,
  SAMPLE_JOBS,
  SAMPLE_MAINTENANCE_TASKS,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_OPERATORS,
  SAMPLE_OWNERS,
  SAMPLE_OWNER_REQUESTS,
  SAMPLE_PAYMENTS,
  SAMPLE_PLATFORM_SETTINGS,
  SAMPLE_SHORTAGE_ALERTS,
  SAMPLE_USERS,
} from '@/data';
import type {
  AccountStatus,
  AgriculturalField,
  AuditActionStatus,
  AuditLog,
  Booking,
  BookingStatus,
  BreakdownReport,
  BreakdownStatus,
  ConflictAlert,
  ConflictStatus,
  Equipment,
  Farmer,
  GroupBooking,
  Invoice,
  Job,
  JobCompletionMetrics,
  MaintenanceStatus,
  MaintenanceTask,
  Notification,
  Operator,
  Owner,
  OwnerRegistrationRequest,
  Payment,
  PaymentMethod,
  PlatformSettings,
  ShortageAlert,
  ShortageStatus,
  User,
  UserRole,
} from '@/types';
import { STORAGE_KEYS, USE_MOCK_DATA } from '@/utils/constants';
import { generateId } from '@/utils/format';

/**
 * In-memory + localStorage local preview state container.
 * Active ONLY when VITE_USE_MOCK_DATA=true (USE_MOCK_DATA).
 * All records and mutations here are sample data — NOT backend persistence.
 */
interface PreviewStoreState {
  users: User[];
  farmers: Farmer[];
  operators: Operator[];
  owners: Owner[];
  fields: AgriculturalField[];
  ownerRequests: OwnerRegistrationRequest[];
  equipment: Equipment[];
  bookings: Booking[];
  groupBookings: GroupBooking[];
  shortages: ShortageAlert[];
  conflicts: ConflictAlert[];
  jobs: Job[];
  breakdowns: BreakdownReport[];
  maintenanceTasks: MaintenanceTask[];
  invoices: Invoice[];
  payments: Payment[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  settings: PlatformSettings;
}

function createInitialPreviewState(): PreviewStoreState {
  return {
    users: SAMPLE_USERS,
    farmers: SAMPLE_FARMERS,
    operators: SAMPLE_OPERATORS,
    owners: SAMPLE_OWNERS,
    fields: SAMPLE_FIELDS,
    ownerRequests: SAMPLE_OWNER_REQUESTS,
    equipment: SAMPLE_EQUIPMENT,
    bookings: SAMPLE_BOOKINGS,
    groupBookings: SAMPLE_GROUP_BOOKINGS,
    shortages: SAMPLE_SHORTAGE_ALERTS,
    conflicts: SAMPLE_CONFLICT_ALERTS,
    jobs: SAMPLE_JOBS,
    breakdowns: SAMPLE_BREAKDOWNS,
    maintenanceTasks: SAMPLE_MAINTENANCE_TASKS,
    invoices: SAMPLE_INVOICES,
    payments: SAMPLE_PAYMENTS,
    notifications: SAMPLE_NOTIFICATIONS,
    auditLogs: SAMPLE_AUDIT_LOGS,
    settings: SAMPLE_PLATFORM_SETTINGS,
  };
}

function createEmptyState(): PreviewStoreState {
  return {
    users: [],
    farmers: [],
    operators: [],
    owners: [],
    fields: [],
    ownerRequests: [],
    equipment: [],
    bookings: [],
    groupBookings: [],
    shortages: [],
    conflicts: [],
    jobs: [],
    breakdowns: [],
    maintenanceTasks: [],
    invoices: [],
    payments: [],
    notifications: [],
    auditLogs: [],
    settings: SAMPLE_PLATFORM_SETTINGS,
  };
}

function loadInitialState(): PreviewStoreState {
  if (!USE_MOCK_DATA) {
    return createEmptyState();
  }
  if (typeof window === 'undefined') {
    return createInitialPreviewState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PREVIEW_STATE);
    if (!raw) return createInitialPreviewState();
    const parsed = JSON.parse(raw) as Partial<PreviewStoreState>;
    return { ...createInitialPreviewState(), ...parsed };
  } catch {
    return createInitialPreviewState();
  }
}

function parseTimeMinutes(time24: string): number {
  const parts = time24.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60).toString().padStart(2, '0');
  const m = (clamped % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

export interface AppDataContextValue extends PreviewStoreState {
  isPreviewMode: boolean;
  resetPreviewData: () => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;
  pushNotification: (notification: Omit<Notification, 'id' | 'createdAt' | 'read'>) => void;

  // Audit
  addAuditLog: (entry: {
    actorId: string;
    actorName: string;
    actorRole: AuditLog['actorRole'];
    action: string;
    targetEntity: string;
    targetId?: string;
    details: string;
    status?: AuditActionStatus;
  }) => void;

  // Farmer profile & fields
  updateUserProfile: (userId: string, updates: Partial<User>) => void;
  addField: (field: Omit<AgriculturalField, 'id'>) => AgriculturalField;
  updateField: (fieldId: string, updates: Partial<AgriculturalField>) => void;
  deleteField: (fieldId: string) => void;

  // Equipment (Owner)
  addEquipment: (equipment: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => Equipment;
  updateEquipment: (equipmentId: string, updates: Partial<Equipment>) => void;
  deleteEquipment: (equipmentId: string) => void;

  // Operators (Owner)
  addOperator: (operator: Omit<Operator, 'id' | 'createdAt' | 'role'>) => Operator;
  updateOperator: (operatorId: string, updates: Partial<Operator>) => void;

  // Bookings & Groups
  createBooking: (
    booking: Omit<Booking, 'id' | 'createdAt' | 'updatedAt' | 'statusHistory' | 'status'>
  ) => Booking;
  createGroupBooking: (
    group: Omit<GroupBooking, 'id' | 'createdAt'>
  ) => GroupBooking;
  updateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    note?: string,
    updatedBy?: string,
    rejectionReason?: string
  ) => void;
  assignOperatorToBooking: (
    bookingId: string,
    operatorId: string,
    updatedBy: string
  ) => void;

  // Shortages & Conflicts
  updateShortageStatus: (
    shortageId: string,
    status: ShortageStatus,
    notes?: string
  ) => void;
  updateConflictStatus: (
    conflictId: string,
    status: ConflictStatus,
    resolutionNotes?: string
  ) => void;

  // Operator jobs & verification
  startJob: (jobId: string) => void;
  updateJobProgress: (jobId: string, progressPercent: number) => void;
  completeJob: (jobId: string, metrics: JobCompletionMetrics) => void;
  verifyOrDisputeJob: (
    jobId: string,
    decision: 'VERIFIED' | 'DISPUTED',
    note: string,
    farmerName: string
  ) => void;

  // Breakdowns & Maintenance
  addBreakdownReport: (
    report: Omit<BreakdownReport, 'id' | 'status' | 'createdAt' | 'updatedAt'>
  ) => BreakdownReport;
  updateBreakdownReport: (
    reportId: string,
    updates: Partial<BreakdownReport> & { status?: BreakdownStatus }
  ) => void;
  addMaintenanceTask: (
    task: Omit<MaintenanceTask, 'id' | 'createdAt' | 'updatedAt'>
  ) => MaintenanceTask;
  updateMaintenanceTask: (
    taskId: string,
    updates: Partial<MaintenanceTask> & { status?: MaintenanceStatus }
  ) => void;

  // Payments & Invoices (Sample only)
  recordPreviewPayment: (payload: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    notes?: string;
    recordedBy: string;
  }) => Payment | null;

  // Admin
  updateUserStatus: (userId: string, status: AccountStatus, adminName: string) => void;
  updateUserRole: (userId: string, role: UserRole, adminName: string) => void;
  reviewOwnerRequest: (
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewNotes: string,
    reviewedBy: string
  ) => void;
  updatePlatformSettings: (
    updates: Partial<PlatformSettings>,
    adminName: string
  ) => void;
  registerPreviewUser: (user: User) => void;
  addOwnerRequest: (
    request: Omit<OwnerRegistrationRequest, 'id' | 'submittedAt' | 'status'>
  ) => OwnerRegistrationRequest;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PreviewStoreState>(loadInitialState);

  useEffect(() => {
    if (!USE_MOCK_DATA || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.PREVIEW_STATE, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state]);

  const resetPreviewData = useCallback(() => {
    const fresh = USE_MOCK_DATA ? createInitialPreviewState() : createEmptyState();
    setState(fresh);
  }, []);

  const addAuditLog = useCallback(
    (entry: {
      actorId: string;
      actorName: string;
      actorRole: AuditLog['actorRole'];
      action: string;
      targetEntity: string;
      targetId?: string;
      details: string;
      status?: AuditActionStatus;
    }) => {
      const log: AuditLog = {
        id: generateId('LOG'),
        actorId: entry.actorId,
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        action: entry.action,
        targetEntity: entry.targetEntity,
        targetId: entry.targetId,
        details: entry.details,
        status: entry.status ?? 'SUCCESS',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [log, ...prev.auditLogs],
      }));
    },
    []
  );

  const pushNotification = useCallback(
    (notification: Omit<Notification, 'id' | 'createdAt' | 'read'>) => {
      const next: Notification = {
        ...notification,
        id: generateId('NOTIF'),
        read: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        notifications: [next, ...prev.notifications],
      }));
    },
    []
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback((role: UserRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.recipientRole === role ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const updateUserProfile = useCallback((userId: string, updates: Partial<User>) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, ...updates } : u)),
      farmers: prev.farmers.map((f) =>
        f.id === userId ? { ...f, ...updates, role: 'FARMER' } : f
      ),
      operators: prev.operators.map((o) =>
        o.id === userId ? { ...o, ...updates, role: 'OPERATOR' } : o
      ),
      owners: prev.owners.map((ow) =>
        ow.id === userId ? { ...ow, ...updates, role: 'OWNER' } : ow
      ),
    }));
  }, []);

  const addField = useCallback((field: Omit<AgriculturalField, 'id'>): AgriculturalField => {
    const newField: AgriculturalField = {
      ...field,
      id: generateId('FLD'),
    };
    setState((prev) => ({
      ...prev,
      fields: [newField, ...prev.fields],
      farmers: prev.farmers.map((f) =>
        f.id === field.farmerId ? { ...f, fields: [newField, ...f.fields] } : f
      ),
    }));
    return newField;
  }, []);

  const updateField = useCallback(
    (fieldId: string, updates: Partial<AgriculturalField>) => {
      setState((prev) => ({
        ...prev,
        fields: prev.fields.map((f) => (f.id === fieldId ? { ...f, ...updates } : f)),
        farmers: prev.farmers.map((farmer) => ({
          ...farmer,
          fields: farmer.fields.map((f) =>
            f.id === fieldId ? { ...f, ...updates } : f
          ),
        })),
      }));
    },
    []
  );

  const deleteField = useCallback((fieldId: string) => {
    setState((prev) => ({
      ...prev,
      fields: prev.fields.filter((f) => f.id !== fieldId),
      farmers: prev.farmers.map((farmer) => ({
        ...farmer,
        fields: farmer.fields.filter((f) => f.id !== fieldId),
      })),
    }));
  }, []);

  const addEquipment = useCallback(
    (equipment: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>): Equipment => {
      const now = new Date().toISOString();
      const created: Equipment = {
        ...equipment,
        id: generateId('EQ'),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        equipment: [created, ...prev.equipment],
      }));
      return created;
    },
    []
  );

  const updateEquipment = useCallback(
    (equipmentId: string, updates: Partial<Equipment>) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        equipment: prev.equipment.map((item) =>
          item.id === equipmentId ? { ...item, ...updates, updatedAt: now } : item
        ),
      }));
    },
    []
  );

  const deleteEquipment = useCallback((equipmentId: string) => {
    setState((prev) => ({
      ...prev,
      equipment: prev.equipment.filter((item) => item.id !== equipmentId),
    }));
  }, []);

  const addOperator = useCallback(
    (operator: Omit<Operator, 'id' | 'createdAt' | 'role'>): Operator => {
      const created: Operator = {
        ...operator,
        id: generateId('OPR'),
        role: 'OPERATOR',
        createdAt: new Date().toISOString(),
        isPreviewAccount: true,
      };
      setState((prev) => ({
        ...prev,
        operators: [created, ...prev.operators],
        users: [created, ...prev.users],
      }));
      return created;
    },
    []
  );

  const updateOperator = useCallback(
    (operatorId: string, updates: Partial<Operator>) => {
      setState((prev) => ({
        ...prev,
        operators: prev.operators.map((op) =>
          op.id === operatorId ? { ...op, ...updates } : op
        ),
        users: prev.users.map((u) =>
          u.id === operatorId ? { ...u, ...updates } : u
        ),
      }));
    },
    []
  );

  const createBooking = useCallback(
    (
      payload: Omit<
        Booking,
        'id' | 'createdAt' | 'updatedAt' | 'statusHistory' | 'status'
      >
    ): Booking => {
      const now = new Date().toISOString();
      const created: Booking = {
        ...payload,
        id: generateId('BK'),
        status: 'PENDING',
        statusHistory: [
          {
            status: 'PENDING',
            timestamp: now,
            note: 'Booking submitted (sample)',
            updatedBy: payload.farmerName,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => {
        const newStart = parseTimeMinutes(created.startTime);
        const newEnd = newStart + created.durationHours * 60;

        // Detect sample time overlap with existing active bookings on same equipment & date
        const overlapping = prev.bookings.find((existing) => {
          if (
            existing.equipmentId !== created.equipmentId ||
            existing.scheduledDate !== created.scheduledDate ||
            ['REJECTED', 'CANCELLED', 'VERIFIED', 'COMPLETED'].includes(existing.status)
          ) {
            return false;
          }
          const exStart = parseTimeMinutes(existing.startTime);
          const exEnd = exStart + existing.durationHours * 60;
          return newStart < exEnd && exStart < newEnd;
        });

        const nextConflicts = overlapping
          ? [
              {
                id: generateId('CF'),
                ownerId: created.ownerId,
                equipmentId: created.equipmentId,
                equipmentName: created.equipmentName,
                bookingAId: overlapping.id,
                bookingBId: created.id,
                bookingAFarmer: overlapping.farmerName,
                bookingBFarmer: created.farmerName,
                conflictDate: created.scheduledDate,
                bookingATimeRange: `${overlapping.startTime} – ${formatMinutesToTime(
                  parseTimeMinutes(overlapping.startTime) + overlapping.durationHours * 60
                )}`,
                bookingBTimeRange: `${created.startTime} – ${formatMinutesToTime(newEnd)}`,
                status: 'DETECTED' as const,
                alternativeSlots: [
                  `${created.scheduledDate} · ${formatMinutesToTime(
                    parseTimeMinutes(overlapping.startTime) +
                      overlapping.durationHours * 60 +
                      60
                  )}`,
                  'Next available morning slot (sample)',
                ],
                resolutionNotes:
                  'Detected in frontend local preview mode; Spring Boot backend must enforce booking conflict checks.',
                detectedAt: now,
              },
              ...prev.conflicts,
            ]
          : prev.conflicts;

        const nextInvoice: Invoice = {
          id: generateId('INV'),
          invoiceNumber: `AGR-SMPL-${Date.now().toString().slice(-6)}`,
          bookingId: created.id,
          farmerId: created.farmerId,
          farmerName: created.farmerName,
          ownerId: created.ownerId,
          ownerBusinessName: created.ownerBusinessName,
          issueDate: now.slice(0, 10),
          dueDate: created.scheduledDate,
          subtotal: created.estimatedCost,
          taxAmount: 0,
          totalAmount: created.estimatedCost,
          paidAmount: 0,
          pendingAmount: created.estimatedCost,
          status: 'ISSUED',
          lineItems: [
            {
              description: `${created.equipmentName} — ${created.id} (Sample)`,
              quantity: created.durationHours,
              unit: 'hr',
              unitPrice:
                created.durationHours > 0
                  ? Math.round(created.estimatedCost / created.durationHours)
                  : created.estimatedCost,
              amount: created.estimatedCost,
            },
          ],
          notes: 'Sample booking invoice created automatically on request.',
        };

        return {
          ...prev,
          bookings: [created, ...prev.bookings],
          conflicts: nextConflicts,
          invoices: [nextInvoice, ...prev.invoices],
          notifications: [
            {
              id: generateId('NOTIF'),
              recipientId: created.ownerId,
              recipientRole: 'OWNER',
              title: overlapping
                ? 'Booking request with overlap (Sample)'
                : 'New booking request (Sample)',
              message: `${created.farmerName} requested ${created.equipmentName} for ${created.scheduledDate}.`,
              type: 'BOOKING',
              read: false,
              createdAt: now,
              linkTo: overlapping ? '/owner/conflicts' : '/owner/bookings',
            },
            ...prev.notifications,
          ],
        };
      });

      return created;
    },
    []
  );

  const createGroupBooking = useCallback(
    (group: Omit<GroupBooking, 'id' | 'createdAt'>): GroupBooking => {
      const created: GroupBooking = {
        ...group,
        id: generateId('GRP'),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        groupBookings: [created, ...prev.groupBookings],
      }));
      return created;
    },
    []
  );

  const updateBookingStatus = useCallback(
    (
      bookingId: string,
      status: BookingStatus,
      note?: string,
      updatedBy?: string,
      rejectionReason?: string
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((bk) => {
          if (bk.id !== bookingId) return bk;
          return {
            ...bk,
            status,
            rejectionReason: rejectionReason ?? bk.rejectionReason,
            updatedAt: now,
            statusHistory: [
              ...bk.statusHistory,
              { status, timestamp: now, note, updatedBy },
            ],
          };
        }),
      }));
    },
    []
  );

  const assignOperatorToBooking = useCallback(
    (bookingId: string, operatorId: string, updatedBy: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const operator = prev.operators.find((o) => o.id === operatorId);
        const booking = prev.bookings.find((b) => b.id === bookingId);
        if (!operator || !booking) return prev;

        const existingJob = prev.jobs.find((j) => j.bookingId === bookingId);
        const nextJobs = existingJob
          ? prev.jobs.map((j) =>
              j.id === existingJob.id
                ? { ...j, operatorId: operator.id, operatorName: operator.fullName }
                : j
            )
          : [
              {
                id: generateId('JOB'),
                bookingId: booking.id,
                ownerId: booking.ownerId,
                operatorId: operator.id,
                operatorName: operator.fullName,
                farmerId: booking.farmerId,
                farmerName: booking.farmerName,
                farmerPhone: booking.farmerPhone,
                equipmentId: booking.equipmentId,
                equipmentName: booking.equipmentName,
                fieldLocation: booking.fieldLocation,
                scheduledDate: booking.scheduledDate,
                startTime: booking.startTime,
                estimatedDurationHours: booking.durationHours,
                targetAreaAcres: booking.landAreaAcres,
                progressPercent: 0,
                status: 'ASSIGNED' as const,
              },
              ...prev.jobs,
            ];

        return {
          ...prev,
          bookings: prev.bookings.map((bk) =>
            bk.id === bookingId
              ? {
                  ...bk,
                  assignedOperatorId: operator.id,
                  assignedOperatorName: operator.fullName,
                  status: 'SCHEDULED',
                  updatedAt: now,
                  statusHistory: [
                    ...bk.statusHistory,
                    {
                      status: 'SCHEDULED',
                      timestamp: now,
                      note: `Operator ${operator.fullName} assigned`,
                      updatedBy,
                    },
                  ],
                }
              : bk
          ),
          jobs: nextJobs,
          notifications: [
            {
              id: generateId('NOTIF'),
              recipientId: operator.id,
              recipientRole: 'OPERATOR',
              title: 'New job assigned (Sample)',
              message: `Assigned to ${booking.equipmentName} for ${booking.farmerName} on ${booking.scheduledDate}.`,
              type: 'JOB',
              read: false,
              createdAt: now,
              linkTo: '/operator/jobs',
            },
            ...prev.notifications,
          ],
        };
      });
    },
    []
  );

  const updateShortageStatus = useCallback(
    (shortageId: string, status: ShortageStatus, notes?: string) => {
      setState((prev) => ({
        ...prev,
        shortages: prev.shortages.map((s) =>
          s.id === shortageId ? { ...s, status, notes: notes ?? s.notes } : s
        ),
      }));
    },
    []
  );

  const updateConflictStatus = useCallback(
    (conflictId: string, status: ConflictStatus, resolutionNotes?: string) => {
      setState((prev) => ({
        ...prev,
        conflicts: prev.conflicts.map((c) =>
          c.id === conflictId
            ? { ...c, status, resolutionNotes: resolutionNotes ?? c.resolutionNotes }
            : c
        ),
      }));
    },
    []
  );

  const startJob = useCallback((jobId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.jobs.find((j) => j.id === jobId);
      if (!target) return prev;
      return {
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === jobId
            ? { ...j, status: 'IN_PROGRESS', startedAt: now, progressPercent: Math.max(j.progressPercent, 10) }
            : j
        ),
        bookings: prev.bookings.map((b) =>
          b.id === target.bookingId
            ? {
                ...b,
                status: 'IN_PROGRESS',
                updatedAt: now,
                statusHistory: [
                  ...b.statusHistory,
                  { status: 'IN_PROGRESS', timestamp: now, note: 'Operator started job', updatedBy: target.operatorName },
                ],
              }
            : b
        ),
      };
    });
  }, []);

  const updateJobProgress = useCallback((jobId: string, progressPercent: number) => {
    const clamped = Math.max(0, Math.min(100, progressPercent));
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === jobId ? { ...j, progressPercent: clamped } : j
      ),
    }));
  }, []);

  const completeJob = useCallback((jobId: string, metrics: JobCompletionMetrics) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.jobs.find((j) => j.id === jobId);
      if (!target) return prev;
      return {
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'COMPLETED',
                progressPercent: 100,
                completedAt: now,
                completionMetrics: metrics,
                verificationStatus: 'PENDING_REVIEW',
              }
            : j
        ),
        bookings: prev.bookings.map((b) =>
          b.id === target.bookingId
            ? {
                ...b,
                status: 'COMPLETED',
                updatedAt: now,
                statusHistory: [
                  ...b.statusHistory,
                  { status: 'COMPLETED', timestamp: now, note: 'Awaiting farmer verification', updatedBy: target.operatorName },
                ],
              }
            : b
        ),
        notifications: [
          {
            id: generateId('NOTIF'),
            recipientId: target.farmerId,
            recipientRole: 'FARMER',
            title: 'Job ready for verification (Sample)',
            message: `${target.equipmentName} work completed for ${target.bookingId}. Please review and verify.`,
            type: 'JOB',
            read: false,
            createdAt: now,
            linkTo: '/farmer/verification',
          },
          ...prev.notifications,
        ],
      };
    });
  }, []);

  const verifyOrDisputeJob = useCallback(
    (jobId: string, decision: 'VERIFIED' | 'DISPUTED', note: string, farmerName: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.jobs.find((j) => j.id === jobId);
        if (!target) return prev;
        return {
          ...prev,
          jobs: prev.jobs.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  verificationStatus: decision,
                  verificationNotes: decision === 'VERIFIED' ? note : j.verificationNotes,
                  disputeReason: decision === 'DISPUTED' ? note : j.disputeReason,
                  verifiedAt: now,
                }
              : j
          ),
          bookings: prev.bookings.map((b) =>
            b.id === target.bookingId
              ? {
                  ...b,
                  status: decision,
                  updatedAt: now,
                  statusHistory: [
                    ...b.statusHistory,
                    { status: decision, timestamp: now, note, updatedBy: farmerName },
                  ],
                }
              : b
          ),
        };
      });
    },
    []
  );

  const addBreakdownReport = useCallback(
    (
      report: Omit<BreakdownReport, 'id' | 'status' | 'createdAt' | 'updatedAt'>
    ): BreakdownReport => {
      const now = new Date().toISOString();
      const created: BreakdownReport = {
        ...report,
        id: generateId('BR'),
        status: 'REPORTED',
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        breakdowns: [created, ...prev.breakdowns],
        equipment: prev.equipment.map((eq) =>
          eq.id === report.equipmentId
            ? { ...eq, maintenanceStatus: 'NEEDS_SERVICE', updatedAt: now }
            : eq
        ),
        notifications: [
          {
            id: generateId('NOTIF'),
            recipientId: report.ownerId,
            recipientRole: 'OWNER',
            title: 'Breakdown reported (Sample)',
            message: `${report.reportedByOperatorName} reported ${report.issueTitle} on ${report.equipmentName}.`,
            type: 'MAINTENANCE',
            read: false,
            createdAt: now,
            linkTo: '/owner/maintenance',
          },
          ...prev.notifications,
        ],
      }));
      return created;
    },
    []
  );

  const updateBreakdownReport = useCallback(
    (
      reportId: string,
      updates: Partial<BreakdownReport> & { status?: BreakdownStatus }
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        breakdowns: prev.breakdowns.map((br) =>
          br.id === reportId ? { ...br, ...updates, updatedAt: now } : br
        ),
      }));
    },
    []
  );

  const addMaintenanceTask = useCallback(
    (task: Omit<MaintenanceTask, 'id' | 'createdAt' | 'updatedAt'>): MaintenanceTask => {
      const now = new Date().toISOString();
      const created: MaintenanceTask = {
        ...task,
        id: generateId('MT'),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        maintenanceTasks: [created, ...prev.maintenanceTasks],
      }));
      return created;
    },
    []
  );

  const updateMaintenanceTask = useCallback(
    (
      taskId: string,
      updates: Partial<MaintenanceTask> & { status?: MaintenanceStatus }
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        maintenanceTasks: prev.maintenanceTasks.map((mt) =>
          mt.id === taskId
            ? {
                ...mt,
                ...updates,
                completedAt:
                  updates.status === 'COMPLETED' ? now : mt.completedAt,
                updatedAt: now,
              }
            : mt
        ),
      }));
    },
    []
  );

  const recordPreviewPayment = useCallback(
    (payload: {
      invoiceId: string;
      amount: number;
      method: PaymentMethod;
      notes?: string;
      recordedBy: string;
    }): Payment | null => {
      const invoice = state.invoices.find((inv) => inv.id === payload.invoiceId);
      if (!invoice || payload.amount <= 0) return null;

      const now = new Date().toISOString();
      const appliedAmount = Math.min(payload.amount, invoice.pendingAmount);
      const nextPaid = invoice.paidAmount + appliedAmount;
      const nextPending = Math.max(0, invoice.totalAmount - nextPaid);
      const isFull = nextPending === 0;

      const payment: Payment = {
        id: generateId('PAY'),
        invoiceId: invoice.id,
        bookingId: invoice.bookingId,
        farmerId: invoice.farmerId,
        farmerName: invoice.farmerName,
        ownerId: invoice.ownerId,
        ownerBusinessName: invoice.ownerBusinessName,
        amount: appliedAmount,
        method: payload.method,
        status: isFull ? 'PAID' : 'PARTIAL',
        referenceNumber: `SMPL-${Date.now().toString().slice(-6)}`,
        paidAt: now,
        recordedBy: payload.recordedBy,
        notes: payload.notes ?? 'Simulated sample payment (no real transaction).',
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        invoices: prev.invoices.map((inv) =>
          inv.id === invoice.id
            ? {
                ...inv,
                paidAmount: nextPaid,
                pendingAmount: nextPending,
                status: isFull ? 'PAID' : 'PARTIALLY_PAID',
              }
            : inv
        ),
      }));

      return payment;
    },
    [state.invoices]
  );

  const updateUserStatus = useCallback(
    (userId: string, status: AccountStatus, adminName: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, status } : u)),
          farmers: prev.farmers.map((f) => (f.id === userId ? { ...f, status } : f)),
          operators: prev.operators.map((o) => (o.id === userId ? { ...o, status } : o)),
          owners: prev.owners.map((ow) => (ow.id === userId ? { ...ow, status } : ow)),
          auditLogs: [
            {
              id: generateId('LOG'),
              actorId: 'USR-ADMIN-01',
              actorName: adminName,
              actorRole: 'ADMIN',
              action: 'USER_STATUS_UPDATED',
              targetEntity: 'User',
              targetId: userId,
              details: `Changed status of ${target?.fullName ?? userId} to ${status} (sample).`,
              status: 'SUCCESS',
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    []
  );

  const updateUserRole = useCallback(
    (userId: string, role: UserRole, adminName: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
          auditLogs: [
            {
              id: generateId('LOG'),
              actorId: 'USR-ADMIN-01',
              actorName: adminName,
              actorRole: 'ADMIN',
              action: 'USER_ROLE_UPDATED',
              targetEntity: 'User',
              targetId: userId,
              details: `Changed role of ${target?.fullName ?? userId} to ${role} (sample).`,
              status: 'SUCCESS',
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    []
  );

  const reviewOwnerRequest = useCallback(
    (
      requestId: string,
      decision: 'APPROVED' | 'REJECTED',
      reviewNotes: string,
      reviewedBy: string
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const req = prev.ownerRequests.find((r) => r.id === requestId);
        const newOwner: Owner | null =
          req && decision === 'APPROVED'
            ? {
                id: generateId('USR-OWN'),
                fullName: req.applicantName,
                email: req.email,
                phone: req.phone,
                role: 'OWNER',
                status: 'ACTIVE',
                businessName: req.businessName,
                businessAddress: req.businessAddress,
                gstOrRegNumber: req.gstOrRegNumber,
                serviceArea: req.serviceArea,
                totalEquipmentCount: req.fleetSizeEstimate,
                approvalStatus: 'APPROVED',
                approvedAt: now,
                createdAt: now,
                isPreviewAccount: true,
              }
            : null;

        return {
          ...prev,
          ownerRequests: prev.ownerRequests.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: decision,
                  reviewNotes,
                  reviewedAt: now,
                  reviewedBy,
                }
              : r
          ),
          owners: newOwner ? [newOwner, ...prev.owners] : prev.owners,
          users: newOwner ? [newOwner, ...prev.users] : prev.users,
          auditLogs: [
            {
              id: generateId('LOG'),
              actorId: 'USR-ADMIN-01',
              actorName: reviewedBy,
              actorRole: 'ADMIN',
              action: `OWNER_REQUEST_${decision}`,
              targetEntity: 'OwnerRegistrationRequest',
              targetId: requestId,
              details: `${decision} registration for ${req?.businessName ?? requestId} (sample).`,
              status: 'SUCCESS',
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    []
  );

  const updatePlatformSettings = useCallback(
    (updates: Partial<PlatformSettings>, adminName: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates, updatedAt: now },
        auditLogs: [
          {
            id: generateId('LOG'),
            actorId: 'USR-ADMIN-01',
            actorName: adminName,
            actorRole: 'ADMIN',
            action: 'SETTINGS_UPDATED',
            targetEntity: 'PlatformSettings',
            details: 'Updated platform configuration (sample).',
            status: 'SUCCESS',
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
    },
    []
  );

  const registerPreviewUser = useCallback((user: User) => {
    setState((prev) => ({
      ...prev,
      users: [user, ...prev.users],
      farmers:
        user.role === 'FARMER'
          ? [
              {
                ...user,
                role: 'FARMER',
                village: user.village ?? '',
                district: user.district ?? '',
                state: user.state ?? '',
                fields: [],
                creditLimit: 25000,
                pendingCredit: 0,
              },
              ...prev.farmers,
            ]
          : prev.farmers,
    }));
  }, []);

  const addOwnerRequest = useCallback(
    (
      request: Omit<OwnerRegistrationRequest, 'id' | 'submittedAt' | 'status'>
    ): OwnerRegistrationRequest => {
      const created: OwnerRegistrationRequest = {
        ...request,
        id: generateId('REQ-OWN'),
        submittedAt: new Date().toISOString(),
        status: 'PENDING',
      };
      setState((prev) => ({
        ...prev,
        ownerRequests: [created, ...prev.ownerRequests],
      }));
      return created;
    },
    []
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      ...state,
      isPreviewMode: USE_MOCK_DATA,
      resetPreviewData,
      markNotificationRead,
      markAllNotificationsRead,
      pushNotification,
      addAuditLog,
      updateUserProfile,
      addField,
      updateField,
      deleteField,
      addEquipment,
      updateEquipment,
      deleteEquipment,
      addOperator,
      updateOperator,
      createBooking,
      createGroupBooking,
      updateBookingStatus,
      assignOperatorToBooking,
      updateShortageStatus,
      updateConflictStatus,
      startJob,
      updateJobProgress,
      completeJob,
      verifyOrDisputeJob,
      addBreakdownReport,
      updateBreakdownReport,
      addMaintenanceTask,
      updateMaintenanceTask,
      recordPreviewPayment,
      updateUserStatus,
      updateUserRole,
      reviewOwnerRequest,
      updatePlatformSettings,
      registerPreviewUser,
      addOwnerRequest,
    }),
    [
      state,
      resetPreviewData,
      markNotificationRead,
      markAllNotificationsRead,
      pushNotification,
      addAuditLog,
      updateUserProfile,
      addField,
      updateField,
      deleteField,
      addEquipment,
      updateEquipment,
      deleteEquipment,
      addOperator,
      updateOperator,
      createBooking,
      createGroupBooking,
      updateBookingStatus,
      assignOperatorToBooking,
      updateShortageStatus,
      updateConflictStatus,
      startJob,
      updateJobProgress,
      completeJob,
      verifyOrDisputeJob,
      addBreakdownReport,
      updateBreakdownReport,
      addMaintenanceTask,
      updateMaintenanceTask,
      recordPreviewPayment,
      updateUserStatus,
      updateUserRole,
      reviewOwnerRequest,
      updatePlatformSettings,
      registerPreviewUser,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error('useAppData must be used within an AppDataProvider');
  }
  return context;
}
