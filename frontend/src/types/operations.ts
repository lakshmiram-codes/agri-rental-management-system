export type JobStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type WorkVerificationStatus = 'PENDING_REVIEW' | 'VERIFIED' | 'DISPUTED';

export interface JobCompletionMetrics {
  workingHours: number;
  startMeterReading: number;
  endMeterReading: number;
  areaCoveredAcres: number;
  dieselConsumptionLiters: number;
  workNotes: string;
  evidenceFileNames: string[];
  submittedAt: string;
}

export interface Job {
  id: string;
  bookingId: string;
  ownerId: string;
  operatorId: string;
  operatorName: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  equipmentId: string;
  equipmentName: string;
  fieldLocation: string;
  scheduledDate: string;
  startTime: string;
  estimatedDurationHours: number;
  targetAreaAcres: number;
  progressPercent: number;
  status: JobStatus;
  startedAt?: string;
  completedAt?: string;
  completionMetrics?: JobCompletionMetrics;
  verificationStatus?: WorkVerificationStatus;
  verificationNotes?: string;
  disputeReason?: string;
  verifiedAt?: string;
}

export type BreakdownSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type BreakdownStatus =
  | 'REPORTED'
  | 'UNDER_REVIEW'
  | 'MAINTENANCE_ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED';

export interface BreakdownReport {
  id: string;
  equipmentId: string;
  equipmentName: string;
  ownerId: string;
  reportedByOperatorId: string;
  reportedByOperatorName: string;
  relatedJobId?: string;
  breakdownDate: string;
  issueTitle: string;
  description: string;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  replacementEquipmentId?: string;
  replacementEquipmentName?: string;
  expectedAvailabilityDate?: string;
  resolutionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface MaintenanceTask {
  id: string;
  equipmentId: string;
  equipmentName: string;
  ownerId: string;
  assignedOperatorId?: string;
  assignedOperatorName?: string;
  breakdownReportId?: string;
  title: string;
  description: string;
  scheduledDate: string;
  expectedCompletionDate?: string;
  status: MaintenanceStatus;
  repairNotes?: string;
  partsReplaced?: string;
  costEstimate?: number;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

