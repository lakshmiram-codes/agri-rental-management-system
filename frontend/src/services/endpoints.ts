/**
 * Verified Spring Boot Backend API Endpoint Map.
 * Reconciled against all 16 controllers in backend/src/main/java/com/agrirent/controller/.
 * Base URL configured via VITE_API_BASE_URL (default: http://localhost:8080/api).
 */
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
  },
  FARMER: {
    PROFILE: '/farmers/me',
    FIELDS: '/farmers/me/fields',
    FIELD_BY_ID: (fieldId: string) => `/farmers/me/fields/${fieldId}`,
    BOOKINGS: '/farmers/me/bookings',
    INVOICES: '/farmers/me/invoices',
    PAYMENTS: '/farmers/me/payments',
    /** @deprecated Use BOOKINGS.VERIFY(bookingId) instead */
    WORK_VERIFICATION: (bookingId: string) => `/bookings/${bookingId}/verify`,
  },
  OPERATOR: {
    ME: '/operator/me',
    JOBS: '/operator/jobs',
    JOB_BY_ID: (id: string) => `/operator/jobs/${id}`,
    START_JOB: (id: string) => `/operator/jobs/${id}/start`,
    JOB_PROGRESS: (id: string) => `/operator/jobs/${id}/progress`,
    COMPLETE_JOB: (id: string) => `/operator/jobs/${id}/complete`,
    BREAKDOWNS: '/operator/breakdowns',
    MAINTENANCE: '/operator/maintenance-tasks',
    MAINTENANCE_BY_ID: (id: string) => `/operator/maintenance-tasks/${id}`,
  },
  OWNER: {
    BUSINESS: '/owner/business',
    LOCATIONS: '/owner/locations',
    LOCATION_BY_ID: (locationId: string) => `/owner/locations/${locationId}`,
    EQUIPMENT: '/owner/equipment',
    EQUIPMENT_BY_ID: (id: string) => `/owner/equipment/${id}`,
    EQUIPMENT_AVAILABILITY: (id: string) => `/owner/equipment/${id}/availability`,
    OPERATORS: '/owner/operators',
    OPERATOR_BY_ID: (id: string) => `/owner/operators/${id}`,
    ASSIGN_OPERATOR_TO_JOB: (jobId: string) => `/owner/jobs/${jobId}/assign-operator`,
    ASSIGN_OPERATOR_TO_BOOKING: (bookingId: string) =>
      `/owner/bookings/${bookingId}/assign-operator`,
    BOOKINGS: '/owner/bookings',
    BOOKING_APPROVE: (id: string) => `/owner/bookings/${id}/approve`,
    BOOKING_REJECT: (id: string) => `/owner/bookings/${id}/reject`,
    BOOKING_SCHEDULE: (id: string) => `/owner/bookings/${id}/schedule`,
    SHORTAGES: '/owner/shortages',
    WAITLIST: '/owner/waitlist',
    WAITLIST_RESOLVE: (id: string) => `/owner/waitlist/${id}/resolve`,
    CONFLICTS: '/owner/booking-conflicts',
    CONFLICT_ALTERNATIVES: (id: string) => `/owner/booking-conflicts/${id}/alternatives`,
    CONFLICT_RESOLVE: (id: string) => `/owner/booking-conflicts/${id}/resolve`,
    BREAKDOWNS: '/owner/breakdowns',
    BREAKDOWN_BY_ID: (id: string) => `/owner/breakdowns/${id}`,
    BREAKDOWN_REVIEW: (id: string) => `/owner/breakdowns/${id}/review`,
    MAINTENANCE: '/owner/maintenance-tasks',
    MAINTENANCE_BY_ID: (id: string) => `/owner/maintenance-tasks/${id}`,
    INVOICES: '/owner/invoices',
    PAYMENTS: '/owner/payments',
    CREDIT_RECORDS: '/owner/credit-records',
    ANALYTICS: '/owner/analytics',
  },
  ADMIN: {
    DASHBOARD: '/admin/dashboard',
    USERS: '/admin/users',
    USER_BY_ID: (id: string) => `/admin/users/${id}`,
    USER_STATUS: (id: string) => `/admin/users/${id}/status`,
    USER_ROLE: (id: string) => `/admin/users/${id}/role`,
    OWNER_APPROVALS: '/admin/owner-approvals',
    OWNER_APPROVE: (ownerId: string) => `/admin/owner-approvals/${ownerId}/approve`,
    OWNER_REJECT: (ownerId: string) => `/admin/owner-approvals/${ownerId}/reject`,
    /** @deprecated Use OWNER_APPROVALS instead */
    OWNER_REQUESTS: '/admin/owner-approvals',
    /** @deprecated Use OWNER_APPROVE / OWNER_REJECT instead */
    OWNER_REQUEST_REVIEW: (ownerId: string) => `/admin/owner-approvals/${ownerId}/approve`,
    MONITORING: '/admin/platform-monitoring',
    AUDIT_LOGS: '/admin/audit-logs',
    SETTINGS: '/admin/settings',
  },
  EQUIPMENT: {
    BASE: '/equipment',
    CATEGORIES: '/equipment/categories',
    BY_ID: (id: string) => `/equipment/${id}`,
    AVAILABILITY: (id: string) => `/equipment/${id}/availability`,
  },
  BOOKINGS: {
    BASE: '/bookings',
    BY_ID: (id: string) => `/bookings/${id}`,
    CANCEL: (id: string) => `/bookings/${id}/cancel`,
    VERIFICATION: (id: string) => `/bookings/${id}/verification`,
    VERIFY: (id: string) => `/bookings/${id}/verify`,
    DISPUTES: (id: string) => `/bookings/${id}/disputes`,
    /** @deprecated Use GROUP_BOOKINGS.BASE instead */
    GROUP: '/group-bookings',
    /** @deprecated Use OWNER.BOOKING_APPROVE instead */
    APPROVE: (id: string) => `/owner/bookings/${id}/approve`,
    /** @deprecated Use OWNER.BOOKING_REJECT instead */
    REJECT: (id: string) => `/owner/bookings/${id}/reject`,
    /** @deprecated Use OWNER.ASSIGN_OPERATOR_TO_BOOKING instead */
    ASSIGN: (id: string) => `/owner/bookings/${id}/assign-operator`,
  },
  GROUP_BOOKINGS: {
    BASE: '/group-bookings',
    BY_ID: (id: string) => `/group-bookings/${id}`,
    MEMBERS: (id: string) => `/group-bookings/${id}/members`,
    MEMBER_BY_ID: (id: string, memberId: string) =>
      `/group-bookings/${id}/members/${memberId}`,
  },
  PAYMENTS: {
    RECORD: '/payments/record',
    BY_ID: (id: string) => `/payments/${id}`,
    CREATE_INVOICE: '/invoices',
    INVOICE_BY_ID: (id: string) => `/invoices/${id}`,
    /** @deprecated Use OWNER.PAYMENTS instead */
    BASE: '/owner/payments',
    /** @deprecated Use OWNER.INVOICES or CREATE_INVOICE instead */
    INVOICES: '/owner/invoices',
  },
} as const;
