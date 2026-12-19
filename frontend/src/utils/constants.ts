import type { ApiResponse, ApiError } from '../types/common';

export type { ApiResponse, ApiError };

export const APP_NAME = import.meta.env.VITE_APP_NAME ?? 'AgriRent';

export const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA !== 'false';

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'agrirent_auth_token',
  REFRESH_TOKEN: 'agrirent_refresh_token',
  AUTH_USER: 'agrirent_auth_user',
  AUTH_EXPIRES_AT: 'agrirent_auth_expires_at',
  REMEMBER_ME: 'agrirent_remember_me',
  PREVIEW_STATE: 'agrirent_preview_state_v1',
} as const;

export const EQUIPMENT_CATEGORIES = [
  'Tractor',
  'Harvester',
  'Rotavator',
  'Seed Drill',
  'Sprayer',
  'Plough',
  'Thresher',
  'Cultivator',
  'Other',
] as const;

export const BOOKING_STATUS_ORDER = [
  'PENDING',
  'APPROVED',
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'VERIFIED',
] as const;

export const DEFAULT_PAGE_SIZE = 8;

export const CURRENCY_SYMBOL = '₹';

