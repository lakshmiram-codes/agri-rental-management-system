export type BookingType = 'INDIVIDUAL' | 'GROUP';

export type BookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'SCHEDULED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'VERIFIED'
  | 'DISPUTED'
  | 'CANCELLED';

export type GroupBookingStatus = 'FORMING' | 'REQUESTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface GroupParticipant {
  id: string;
  farmerName: string;
  phone: string;
  village: string;
  landAreaAcres: number;
  confirmed: boolean;
}

export interface GroupBooking {
  id: string;
  groupName: string;
  organizerFarmerId: string;
  organizerFarmerName: string;
  equipmentId: string;
  equipmentName: string;
  ownerId: string;
  scheduledDate: string;
  totalAreaAcres: number;
  estimatedTotalCost: number;
  status: GroupBookingStatus;
  participants: GroupParticipant[];
  notes?: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingType: BookingType;
  groupBookingId?: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  ownerId: string;
  ownerBusinessName: string;
  equipmentId: string;
  equipmentName: string;
  equipmentCategory: string;
  assignedOperatorId?: string;
  assignedOperatorName?: string;
  fieldId?: string;
  fieldName: string;
  fieldLocation: string;
  scheduledDate: string;
  startTime: string;
  durationHours: number;
  landAreaAcres: number;
  instructions?: string;
  estimatedCost: number;
  finalCost?: number;
  status: BookingStatus;
  rejectionReason?: string;
  statusHistory: Array<{
    status: BookingStatus;
    timestamp: string;
    note?: string;
    updatedBy?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface BookingFormData {
  equipmentId: string;
  bookingType: BookingType;
  fieldId: string;
  customFieldLocation: string;
  scheduledDate: string;
  startTime: string;
  durationHours: string;
  landAreaAcres: string;
  instructions: string;
  groupName: string;
}

export type ShortageStatus = 'OPEN' | 'WAITLISTED' | 'ALTERNATIVE_SUGGESTED' | 'RESOLVED';

export interface ShortageAlert {
  id: string;
  bookingId?: string;
  ownerId: string;
  requestedEquipmentName: string;
  equipmentCategory: string;
  requiredDate: string;
  requestedQuantity: number;
  availableQuantity: number;
  status: ShortageStatus;
  waitlistCount: number;
  suggestedAlternatives: string[];
  suggestedTimeSlots: string[];
  notes?: string;
  createdAt: string;
}

export type ConflictStatus = 'DETECTED' | 'ALTERNATIVE_PROPOSED' | 'RESOLVED';

export interface ConflictAlert {
  id: string;
  ownerId: string;
  equipmentId: string;
  equipmentName: string;
  bookingAId: string;
  bookingBId: string;
  bookingAFarmer: string;
  bookingBFarmer: string;
  conflictDate: string;
  bookingATimeRange: string;
  bookingBTimeRange: string;
  status: ConflictStatus;
  alternativeSlots: string[];
  resolutionNotes?: string;
  detectedAt: string;
}

