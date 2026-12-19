import type {
  AccountStatus,
  OperatorAvailability,
  PublicRegistrableRole,
  UserRole,
} from './auth';
import type { InvoiceStatus, PaymentMethod, PaymentStatus } from './billing';
import type { BookingStatus, BookingType, ConflictStatus, GroupBookingStatus, ShortageStatus } from './booking';
import type { AuditActionStatus } from './common';
import type { EquipmentAvailability, MaintenanceCondition } from './equipment';
import type {
  BreakdownSeverity,
  BreakdownStatus,
  JobStatus,
  MaintenanceStatus,
  WorkVerificationStatus,
} from './operations';

/**
 * Exact Spring Boot backend enum & DTO contracts verified against:
 * backend/src/main/java/com/agrirent/common/enums/*.java
 * backend/src/main/java/com/agrirent/dto/** /*.java
 */

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type EquipmentCategoryCode =
  | 'TRACTOR'
  | 'HARVESTER'
  | 'ROTAVATOR'
  | 'SEED_DRILL'
  | 'SPRAYER'
  | 'PLOUGH'
  | 'THRESHER'
  | 'CULTIVATOR'
  | 'OTHER';

export const EQUIPMENT_CATEGORY_DISPLAY: Record<EquipmentCategoryCode, string> = {
  TRACTOR: 'Tractor',
  HARVESTER: 'Harvester',
  ROTAVATOR: 'Rotavator',
  SEED_DRILL: 'Seed Drill',
  SPRAYER: 'Sprayer',
  PLOUGH: 'Plough',
  THRESHER: 'Thresher',
  CULTIVATOR: 'Cultivator',
  OTHER: 'Other',
};

export type PricingUnit = 'PER_HOUR' | 'PER_ACRE' | 'PER_DAY';

export type GroupMemberStatus = 'INVITED' | 'CONFIRMED' | 'DECLINED' | 'REMOVED';

export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED';

export type WaitlistStatus = 'WAITING' | 'NOTIFIED' | 'CONVERTED' | 'CANCELLED' | 'EXPIRED';

export type WaitlistResolutionAction = 'NOTIFY' | 'CONVERT_TO_PENDING' | 'CANCEL';

export type CreditStatus = 'OPEN' | 'PARTIALLY_SETTLED' | 'SETTLED' | 'OVERDUE';

export type BackendNotificationType =
  | 'BOOKING'
  | 'JOB'
  | 'MAINTENANCE'
  | 'BREAKDOWN'
  | 'PAYMENT'
  | 'INVOICE'
  | 'APPROVAL'
  | 'SYSTEM';

// ---------------------------------------------------------------------------
// Auth DTOs
// ---------------------------------------------------------------------------

export interface BackendUserResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  village?: string | null;
  district?: string | null;
  state?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
}

export interface BackendAuthResponse {
  user: BackendUserResponse;
  token: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  refreshExpiresAt: string;
  isMockSession: boolean;
}

export interface BackendRegisterRequest {
  role: PublicRegistrableRole;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword?: string;
  village?: string;
  district?: string;
  state?: string;
  licenseNumber?: string;
  experienceYears?: number;
  skills?: string;
  businessName?: string;
  businessAddress?: string;
  serviceArea?: string;
  gstOrRegNumber?: string;
  fleetSizeEstimate?: number;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface LogoutRequest {
  refreshToken?: string;
}

// ---------------------------------------------------------------------------
// Farmer DTOs
// ---------------------------------------------------------------------------

export interface FarmerFieldRequest {
  fieldName: string;
  village: string;
  district: string;
  state?: string;
  landArea: number;
  areaUnit?: string;
  soilType?: string;
  cropType?: string;
  locationDescription?: string;
  landmark?: string;
  notes?: string;
}

export interface FarmerFieldResponse {
  id: string;
  farmerId: string;
  fieldName: string;
  village: string;
  district: string;
  state?: string | null;
  landArea: number;
  areaUnit?: string | null;
  soilType?: string | null;
  cropType?: string | null;
  locationDescription?: string | null;
  landmark?: string | null;
  notes?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateFarmerProfileRequest {
  fullName: string;
  village?: string;
  district?: string;
  state?: string;
  avatarUrl?: string;
}

export interface FarmerProfileResponse {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  village?: string | null;
  district?: string | null;
  state?: string | null;
  avatarUrl?: string | null;
  creditLimit: number;
  pendingCredit: number;
  fields: FarmerFieldResponse[];
  createdAt: string;
}

export interface FarmerBookingSummaryResponse {
  id: string;
  bookingReference: string;
  bookingType: BookingType;
  ownerBusinessId: string;
  ownerBusinessName: string;
  equipmentId: string;
  equipmentName: string;
  fieldId?: string | null;
  fieldLocationSnapshot: string;
  startDateTime: string;
  endDateTime: string;
  durationHours: number;
  landArea: number;
  areaUnit?: string | null;
  estimatedCost: number;
  finalCost?: number | null;
  status: BookingStatus;
  createdAt: string;
}

export interface FarmerInvoiceSummaryResponse {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  bookingReference: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  extraCharges: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
  status: InvoiceStatus;
  createdAt: string;
}

export interface FarmerPaymentSummaryResponse {
  id: string;
  paymentReference: string;
  invoiceId: string;
  invoiceNumber: string;
  bookingId: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  externalReference?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Equipment DTOs
// ---------------------------------------------------------------------------

export interface EquipmentCategoryResponse {
  code: EquipmentCategoryCode;
  displayName: string;
}

export interface BackendEquipmentResponse {
  id: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  businessLocationId?: string | null;
  name: string;
  category: EquipmentCategoryCode;
  categoryDisplayName: string;
  model: string;
  description?: string | null;
  rentalPrice: number;
  pricingUnit: PricingUnit;
  rentalPricePerHour?: number | null;
  rentalPricePerAcre?: number | null;
  location: string;
  quantityTotal: number;
  quantityAvailable: number;
  availability: EquipmentAvailability;
  maintenanceStatus: MaintenanceCondition;
  imageUrl?: string | null;
  horsepower?: string | null;
  yearOfManufacture?: number | null;
  fuelType?: string | null;
  active: boolean;
  gpsConfigured: boolean;
  locationMode: string;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentAvailabilityResponse {
  equipmentId: string;
  equipmentStatus: EquipmentAvailability;
  windowStart?: string | null;
  windowEnd?: string | null;
  totalUnits: number;
  occupiedUnits: number;
  availableUnits: number;
  occupiedUnitNumbers: number[];
  availableUnitNumbers: number[];
  bookable: boolean;
  reservationGuarantee: boolean;
  gpsConfigured: boolean;
  distanceStatus: string;
  note: string;
}

export interface EquipmentRequest {
  name: string;
  category: EquipmentCategoryCode;
  model: string;
  description?: string;
  rentalPrice: number;
  pricingUnit: PricingUnit;
  rentalPricePerHour?: number;
  rentalPricePerAcre?: number;
  location: string;
  businessLocationId?: string;
  quantityTotal: number;
  availability?: EquipmentAvailability;
  maintenanceStatus?: MaintenanceCondition;
  imageUrl?: string;
  horsepower?: string;
  yearOfManufacture?: number;
  fuelType?: string;
}

export interface UpdateEquipmentAvailabilityRequest {
  availability: EquipmentAvailability;
  quantityAvailable?: number;
}

// ---------------------------------------------------------------------------
// Booking & Group Booking DTOs
// ---------------------------------------------------------------------------

export interface CreateBookingRequest {
  equipmentId: string;
  fieldId?: string;
  fieldLocation?: string;
  startDateTime: string;
  endDateTime: string;
  landArea: number;
  areaUnit?: string;
  instructions?: string;
}

export interface RejectBookingRequest {
  reason: string;
}

export interface ScheduleBookingRequest {
  startDateTime?: string;
  endDateTime?: string;
  note?: string;
}

export interface BookingStatusHistoryResponse {
  status: BookingStatus;
  note?: string | null;
  updatedByUserId?: string | null;
  timestamp: string;
}

export interface BackendBookingResponse {
  id: string;
  bookingReference: string;
  bookingType: BookingType;
  groupBookingId?: string | null;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  equipmentId: string;
  equipmentName: string;
  equipmentCategory: string;
  fieldId?: string | null;
  fieldLocation: string;
  assignedUnitNumber?: number | null;
  startDateTime: string;
  endDateTime: string;
  durationHours: number;
  landArea: number;
  areaUnit?: string | null;
  estimatedCost: number;
  finalCost?: number | null;
  status: BookingStatus;
  instructions?: string | null;
  rejectionReason?: string | null;
  shortageAlertRecorded: boolean;
  statusHistory: BookingStatusHistoryResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateGroupBookingRequest {
  groupName: string;
  equipmentId: string;
  leaderFieldId?: string;
  leaderLandArea: number;
  leaderVillage?: string;
  leaderDistrict?: string;
  scheduledStartDateTime: string;
  scheduledEndDateTime: string;
  notes?: string;
}

export interface AddGroupMemberRequest {
  farmerId?: string;
  fieldId?: string;
  memberName: string;
  phone: string;
  village: string;
  district?: string;
  landArea: number;
}

export interface GroupBookingMemberResponse {
  id: string;
  farmerId?: string | null;
  fieldId?: string | null;
  memberName: string;
  phone: string;
  village: string;
  district?: string | null;
  landArea: number;
  allocatedCostShare: number;
  participationStatus: GroupMemberStatus;
  confirmedAt?: string | null;
  createdAt: string;
}

export interface BackendGroupBookingResponse {
  id: string;
  groupReference: string;
  groupName: string;
  leaderFarmerId: string;
  leaderFarmerName: string;
  equipmentId: string;
  equipmentName: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  primaryBookingId?: string | null;
  scheduledStartDateTime: string;
  scheduledEndDateTime: string;
  totalLandArea: number;
  estimatedTotalCost: number;
  status: GroupBookingStatus;
  notes?: string | null;
  members: GroupBookingMemberResponse[];
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Operator, Job & Work Verification DTOs
// ---------------------------------------------------------------------------

export interface OperatorProfileResponse {
  id: string;
  userId: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  fullName: string;
  email: string;
  phone: string;
  accountStatus: AccountStatus;
  licenseNumber: string;
  experienceYears: number;
  skills?: string | null;
  availabilityStatus: OperatorAvailability;
  village?: string | null;
  district?: string | null;
  state?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOperatorRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  licenseNumber: string;
  experienceYears?: number;
  skills?: string;
  village?: string;
  district?: string;
  state?: string;
}

export interface UpdateOperatorRequest {
  fullName?: string;
  licenseNumber?: string;
  experienceYears?: number;
  skills?: string;
  availabilityStatus?: OperatorAvailability;
  village?: string;
  district?: string;
  state?: string;
}

export interface AssignOperatorRequest {
  operatorId: string;
}

export interface EvidenceReferenceRequest {
  fileName: string;
  referenceUrl?: string;
  contentType?: string;
  notes?: string;
}

export interface CompleteJobRequest {
  workingHours: number;
  startMeterReading: number;
  endMeterReading: number;
  areaCovered: number;
  dieselConsumptionLiters: number;
  workNotes?: string;
  evidenceReferences?: EvidenceReferenceRequest[];
}

export interface UpdateJobProgressRequest {
  progressPercent: number;
}

export interface JobEvidenceResponse {
  id: string;
  fileName: string;
  referenceUrl?: string | null;
  contentType?: string | null;
  notes?: string | null;
  uploadedByUserId: string;
  uploadedAt: string;
}

export interface JobExecutionRecordResponse {
  id: string;
  startTime?: string | null;
  completionTime?: string | null;
  workingHours: number;
  startMeterReading: number;
  endMeterReading: number;
  areaCovered: number;
  dieselConsumptionLiters: number;
  workNotes?: string | null;
  evidence: JobEvidenceResponse[];
  submittedAt: string;
}

export interface BackendJobResponse {
  id: string;
  bookingId: string;
  bookingReference: string;
  ownerBusinessId: string;
  operatorId: string;
  operatorName: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  equipmentId: string;
  equipmentName: string;
  fieldLocation: string;
  targetArea: number;
  areaUnit?: string | null;
  scheduledStartDateTime: string;
  scheduledEndDateTime: string;
  progressPercent: number;
  status: JobStatus;
  verificationStatus?: WorkVerificationStatus | null;
  verificationNotes?: string | null;
  disputeReason?: string | null;
  assignedAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  verifiedAt?: string | null;
  executionRecord?: JobExecutionRecordResponse | null;
  createdAt: string;
  updatedAt: string;
}

export interface VerifyWorkRequest {
  notes?: string;
}

export interface RaiseDisputeRequest {
  reason: string;
}

export interface WorkDisputeResponse {
  id: string;
  bookingId: string;
  jobId: string;
  raisedByFarmerId: string;
  reason: string;
  status: DisputeStatus;
  resolutionNotes?: string | null;
  resolvedByUserId?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface WorkVerificationResponse {
  bookingId: string;
  bookingReference: string;
  bookingStatus: BookingStatus;
  jobId: string;
  jobStatus: JobStatus;
  verificationStatus: WorkVerificationStatus;
  verificationNotes?: string | null;
  disputeReason?: string | null;
  verifiedByUserId?: string | null;
  verifiedAt?: string | null;
  executionRecord?: JobExecutionRecordResponse | null;
  disputes: WorkDisputeResponse[];
}

// ---------------------------------------------------------------------------
// Breakdown & Maintenance DTOs
// ---------------------------------------------------------------------------

export interface CreateBreakdownReportRequest {
  equipmentId: string;
  relatedJobId?: string;
  affectedBookingId?: string;
  breakdownDate?: string;
  issueTitle: string;
  description: string;
  severity: BreakdownSeverity;
}

export interface BackendBreakdownReportResponse {
  id: string;
  equipmentId: string;
  equipmentName: string;
  ownerBusinessId: string;
  reportedByOperatorId: string;
  reportedByOperatorName: string;
  relatedJobId?: string | null;
  affectedBookingId?: string | null;
  breakdownDate: string;
  issueTitle: string;
  description: string;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  replacementEquipmentId?: string | null;
  expectedAvailabilityDate?: string | null;
  resolutionNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AffectedBookingSummary {
  bookingId: string;
  bookingReference: string;
  status: BookingStatus;
  assignedUnitNumber?: number | null;
  startDateTime: string;
  endDateTime: string;
  farmerName: string;
}

export interface BreakdownDetailResponse {
  id: string;
  equipmentId: string;
  equipmentName: string;
  ownerBusinessId: string;
  reportedByOperatorId: string;
  reportedByOperatorName: string;
  relatedJobId?: string | null;
  affectedBookingId?: string | null;
  breakdownDate: string;
  issueTitle: string;
  description: string;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  replacementEquipmentId?: string | null;
  replacementEquipmentName?: string | null;
  expectedAvailabilityDate?: string | null;
  resolutionNotes?: string | null;
  reviewedByUserId?: string | null;
  reviewedAt?: string | null;
  affectedBookings: AffectedBookingSummary[];
  maintenanceCheckPrecision: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewBreakdownRequest {
  status: BreakdownStatus;
  replacementEquipmentId?: string;
  expectedAvailabilityDate?: string;
  resolutionNotes?: string;
}

export interface CreateMaintenanceTaskRequest {
  equipmentId: string;
  assignedOperatorId?: string;
  breakdownReportId?: string;
  title: string;
  description?: string;
  scheduledDate: string;
  expectedCompletionDate?: string;
  costEstimate?: number;
}

export interface UpdateMaintenanceTaskRequest {
  status: MaintenanceStatus;
  assignedOperatorId?: string;
  expectedCompletionDate?: string;
  costEstimate?: number;
  repairNotes?: string;
  partsReplaced?: string;
  actualCost?: number;
  downtimeHours?: number;
  conditionAfterRepair?: MaintenanceCondition;
}

export interface MaintenanceRecordResponse {
  id: string;
  maintenanceTaskId: string;
  equipmentId: string;
  performedByUserId?: string | null;
  performedByName?: string | null;
  repairNotes?: string | null;
  partsReplaced?: string | null;
  actualCost?: number | null;
  downtimeHours?: number | null;
  conditionAfterRepair?: MaintenanceCondition | null;
  recordedAt: string;
}

export interface BackendMaintenanceTaskResponse {
  id: string;
  equipmentId: string;
  equipmentName: string;
  ownerBusinessId: string;
  assignedOperatorId?: string | null;
  assignedOperatorName?: string | null;
  breakdownReportId?: string | null;
  title: string;
  description?: string | null;
  scheduledDate: string;
  expectedCompletionDate?: string | null;
  status: MaintenanceStatus;
  costEstimate?: number | null;
  completedAt?: string | null;
  records: MaintenanceRecordResponse[];
  maintenanceCheckPrecision: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Owner Business, Locations, Shortages, Conflicts, Analytics & Billing DTOs
// ---------------------------------------------------------------------------

export interface OwnerBusinessResponse {
  id: string;
  ownerProfileId: string;
  ownerUserId: string;
  ownerName: string;
  businessName: string;
  businessAddress: string;
  gstOrRegNumber?: string | null;
  serviceArea: string;
  approvalStatus: ApprovalStatus;
  approvedAt?: string | null;
  active: boolean;
  gpsConfigured: boolean;
  locationMode: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateBusinessRequest {
  businessName: string;
  businessAddress: string;
  gstOrRegNumber?: string;
  serviceArea: string;
}

export interface BusinessLocationRequest {
  locationName: string;
  village: string;
  district: string;
  state: string;
  addressDescription?: string;
  primary?: boolean;
}

export interface BusinessLocationResponse {
  id: string;
  ownerBusinessId: string;
  locationName: string;
  village: string;
  district: string;
  state: string;
  addressDescription?: string | null;
  primary: boolean;
  active: boolean;
  gpsConfigured: boolean;
  locationMode: string;
  createdAt: string;
  updatedAt: string;
}

export interface BackendShortageAlertResponse {
  id: string;
  bookingId?: string | null;
  bookingReference?: string | null;
  ownerBusinessId: string;
  equipmentId: string;
  equipmentName: string;
  requestedCategory: EquipmentCategoryCode;
  requiredDate: string;
  requestedQuantity: number;
  availableQuantity: number;
  status: ShortageStatus;
  suggestedAlternatives?: string | null;
  suggestedTimeSlots?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WaitlistEntryResponse {
  id: string;
  shortageAlertId?: string | null;
  farmerId: string;
  farmerName: string;
  ownerBusinessId: string;
  equipmentId: string;
  equipmentName: string;
  requestedStartDateTime: string;
  requestedEndDateTime: string;
  requestedQuantity: number;
  status: WaitlistStatus;
  resolvedBookingId?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResolveWaitlistRequest {
  action: WaitlistResolutionAction;
  notes?: string;
}

export interface BackendBookingConflictResponse {
  id: string;
  ownerBusinessId: string;
  equipmentId: string;
  equipmentName: string;
  bookingAId: string;
  bookingAReference: string;
  bookingBId: string;
  bookingBReference: string;
  conflictDate: string;
  status: ConflictStatus;
  alternativeSlots?: string | null;
  resolutionNotes?: string | null;
  resolvedByUserId?: string | null;
  detectedAt: string;
  resolvedAt?: string | null;
}

export interface ConflictAlternativesResponse {
  conflictId: string;
  equipmentId: string;
  equipmentName: string;
  availableTimeSlots: Array<{
    startDateTime: string;
    endDateTime: string;
    suggestedUnitNumber: number;
  }>;
  alternativeEquipment: Array<{
    equipmentId: string;
    equipmentName: string;
    suggestedUnitNumber: number;
    location: string;
  }>;
  suggestionsOnly: boolean;
  maintenanceCheckPrecision: string;
  note: string;
}

export interface ResolveConflictRequest {
  resolutionNotes: string;
  bookingIdToReschedule?: string;
  newStartDateTime?: string;
  newEndDateTime?: string;
}

export interface BackendMonthlyMetricPoint {
  label: string;
  value: number;
  secondaryValue?: number | null;
}

export interface BackendOwnerAnalyticsResponse {
  ownerBusinessId: string;
  fromDate: string;
  toDate: string;
  activeEquipmentCount: number;
  totalBookings: number;
  bookingsByStatus: Record<string, number>;
  invoiceCount: number;
  totalInvoicedAmount: number;
  paymentCount: number;
  totalPaymentsReceived: number;
  totalOutstandingBalance: number;
  monthlyRevenue: BackendMonthlyMetricPoint[];
  monthlyBookings: BackendMonthlyMetricPoint[];
  equipmentUsage: BackendMonthlyMetricPoint[];
  gpsConfigured: boolean;
  note: string;
}

export interface InvoiceItemRequest {
  description: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
}

export interface CreateInvoiceRequest {
  bookingId: string;
  issueDate?: string;
  dueDate?: string;
  lineItems: InvoiceItemRequest[];
  extraCharges?: number;
  taxAmount?: number;
  notes?: string;
  createCreditRecord: boolean;
}

export interface BackendInvoiceItemResponse {
  id: string;
  description: string;
  quantity: number;
  unit?: string | null;
  unitPrice: number;
  amount: number;
}

export interface BackendInvoiceResponse {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  bookingReference: string;
  farmerId: string;
  farmerName: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  extraCharges: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
  status: InvoiceStatus;
  lineItems: BackendInvoiceItemResponse[];
  notes?: string | null;
  paymentMode: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecordPaymentRequest {
  invoiceId: string;
  amount: number;
  method: Exclude<PaymentMethod, 'CREDIT'>;
  paymentReference?: string;
  externalReference?: string;
  paidAt?: string;
  notes?: string;
}

export interface BackendPaymentResponse {
  id: string;
  paymentReference: string;
  invoiceId: string;
  invoiceNumber: string;
  bookingId: string;
  farmerId: string;
  farmerName: string;
  ownerBusinessId: string;
  ownerBusinessName: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  externalReference?: string | null;
  paidAt?: string | null;
  recordedByUserId?: string | null;
  notes?: string | null;
  trackingMode: string;
  createdAt: string;
}

export interface CreditRecordResponse {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  farmerId: string;
  farmerName: string;
  ownerBusinessId: string;
  totalAmount: number;
  settledAmount: number;
  outstandingAmount: number;
  dueDate?: string | null;
  status: CreditStatus;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Admin DTOs
// ---------------------------------------------------------------------------

export interface AdminDashboardResponse {
  totalUsers: number;
  activeUsers: number;
  usersByRole: Record<string, number>;
  pendingOwnerApprovals: number;
  activeEquipmentCount: number;
  totalBookings: number;
  activeBookings: number;
  openBreakdowns: number;
  unresolvedConflicts: number;
  openShortages: number;
  financialDataExcluded: boolean;
}

export interface PlatformMonitoringResponse {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  pendingOwnerApprovals: number;
  activeBookings: number;
  openBreakdowns: number;
  activeMaintenanceTasks: number;
  unresolvedConflicts: number;
  openShortages: number;
  maintenanceModeEnabled: boolean;
  gpsConfigured: boolean;
  financialDataExcluded: boolean;
}

export interface OwnerApprovalResponse {
  ownerProfileId: string;
  userId: string;
  applicantName: string;
  email: string;
  phone: string;
  userStatus: AccountStatus;
  businessId?: string | null;
  businessName?: string | null;
  businessAddress?: string | null;
  serviceArea?: string | null;
  gstOrRegNumber?: string | null;
  businessActive?: boolean | null;
  fleetSizeEstimate?: number | null;
  status: ApprovalStatus;
  reviewNotes?: string | null;
  reviewedByUserId?: string | null;
  reviewedAt?: string | null;
  approvedAt?: string | null;
  submittedAt: string;
}

export interface ReviewOwnerApprovalRequest {
  reviewNotes?: string;
}

export interface UpdateUserStatusRequest {
  status: AccountStatus;
}

export interface UpdateUserRoleRequest {
  role: UserRole;
}

export interface BackendAuditLogResponse {
  id: string;
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  targetEntity: string;
  targetId?: string | null;
  details: string;
  status: AuditActionStatus;
  createdAt: string;
}

export interface BackendPlatformSettingsResponse {
  id: number;
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultCurrency: string;
  requireOwnerApproval: boolean;
  allowGroupBookings: boolean;
  enableConflictWarnings: boolean;
  maintenanceMode: boolean;
  maxBookingDurationHours: number;
  updatedByUserId?: string | null;
  updatedAt: string;
}

export interface UpdatePlatformSettingsRequest {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultCurrency: string;
  requireOwnerApproval: boolean;
  allowGroupBookings: boolean;
  enableConflictWarnings: boolean;
  maintenanceMode: boolean;
  maxBookingDurationHours: number;
}
