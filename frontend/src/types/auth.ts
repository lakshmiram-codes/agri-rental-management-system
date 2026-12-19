export type UserRole = 'FARMER' | 'OPERATOR' | 'OWNER' | 'ADMIN';

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_APPROVAL' | 'REJECTED';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  village?: string;
  district?: string;
  state?: string;
  createdAt: string;
  avatarUrl?: string;
  isPreviewAccount?: boolean;
}

export interface AgriculturalField {
  id: string;
  farmerId: string;
  name: string;
  village: string;
  district: string;
  areaAcres: number;
  soilType?: string;
  cropType?: string;
  landmark?: string;
  notes?: string;
}

export interface Farmer extends User {
  role: 'FARMER';
  village: string;
  district: string;
  state: string;
  fields: AgriculturalField[];
  creditLimit: number;
  pendingCredit: number;
}

export type OperatorAvailability = 'AVAILABLE' | 'ON_JOB' | 'ON_LEAVE' | 'INACTIVE';

export interface Operator extends User {
  role: 'OPERATOR';
  ownerId: string;
  ownerBusinessName: string;
  licenseNumber: string;
  experienceYears: number;
  skills: string[];
  availability: OperatorAvailability;
  assignedEquipmentIds: string[];
}

export interface Owner extends User {
  role: 'OWNER';
  businessName: string;
  businessAddress: string;
  gstOrRegNumber?: string;
  serviceArea: string;
  totalEquipmentCount: number;
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
  approvedAt?: string;
}

export interface Admin extends User {
  role: 'ADMIN';
  department: string;
  permissionsScope: 'PLATFORM_ONLY';
}

export type AnyRoleUser = Farmer | Operator | Owner | Admin;

export interface OwnerRegistrationRequest {
  id: string;
  applicantName: string;
  businessName: string;
  email: string;
  phone: string;
  serviceArea: string;
  businessAddress: string;
  gstOrRegNumber?: string;
  fleetSizeEstimate: number;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface LoginCredentials {
  identifier: string; // email or phone
  password: string;
  rememberMe: boolean;
}

export type PublicRegistrableRole = Exclude<UserRole, 'ADMIN'>;

export interface RegisterPayload {
  role: PublicRegistrableRole;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  village?: string;
  district?: string;
  state?: string;
  // Operator fields
  licenseNumber?: string;
  experienceYears?: number;
  skills?: string;
  // Owner fields
  businessName?: string;
  businessAddress?: string;
  serviceArea?: string;
  gstOrRegNumber?: string;
}

export interface AuthSession {
  user: User;
  token: string;
  refreshToken?: string;
  expiresAt: string;
  refreshExpiresAt?: string;
  isMockSession: boolean;
}

