export type EquipmentCategory =
  | 'Tractor'
  | 'Harvester'
  | 'Rotavator'
  | 'Seed Drill'
  | 'Sprayer'
  | 'Plough'
  | 'Thresher'
  | 'Cultivator'
  | 'Other';

export type EquipmentAvailability =
  | 'AVAILABLE'
  | 'BOOKED'
  | 'IN_USE'
  | 'MAINTENANCE'
  | 'UNAVAILABLE';

export type MaintenanceCondition = 'EXCELLENT' | 'GOOD' | 'NEEDS_SERVICE' | 'OUT_OF_ORDER';

export interface Equipment {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerBusinessName: string;
  name: string;
  category: EquipmentCategory;
  model: string;
  description: string;
  rentalPricePerHour: number;
  rentalPricePerAcre?: number;
  location: string;
  quantityTotal: number;
  quantityAvailable: number;
  availability: EquipmentAvailability;
  maintenanceStatus: MaintenanceCondition;
  imageUrl?: string;
  horsepower?: string;
  yearOfManufacture?: number;
  fuelType?: string;
  rating?: number;
  totalBookings?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentFilters {
  search: string;
  category: string;
  location: string;
  maxPrice: number | null;
  availability: string;
  sortBy: 'name' | 'price_asc' | 'price_desc' | 'rating_desc';
}

export interface EquipmentFormData {
  name: string;
  category: EquipmentCategory;
  model: string;
  description: string;
  rentalPricePerHour: string;
  rentalPricePerAcre: string;
  location: string;
  quantityTotal: string;
  availability: EquipmentAvailability;
  maintenanceStatus: MaintenanceCondition;
  horsepower: string;
  fuelType: string;
  imageUrl: string;
}

