export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiError {
  success: false;
  message: string;
  statusCode?: number;
  errors?: Record<string, string>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export type SortDirection = 'asc' | 'desc';

export type StatusTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'primary';

export type NotificationType =
  | 'BOOKING'
  | 'JOB'
  | 'MAINTENANCE'
  | 'PAYMENT'
  | 'SYSTEM'
  | 'APPROVAL';

export interface Notification {
  id: string;
  recipientId: string;
  recipientRole: 'FARMER' | 'OPERATOR' | 'OWNER' | 'ADMIN';
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  linkTo?: string;
}

export type AuditActionStatus = 'SUCCESS' | 'WARNING' | 'FAILED';

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: 'FARMER' | 'OPERATOR' | 'OWNER' | 'ADMIN' | 'SYSTEM';
  action: string;
  targetEntity: string;
  targetId?: string;
  details: string;
  status: AuditActionStatus;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultCurrency: string;
  requireOwnerApproval: boolean;
  allowGroupBookings: boolean;
  enableConflictWarnings: boolean;
  maintenanceMode: boolean;
  maxBookingDurationHours: number;
  updatedAt: string;
}

