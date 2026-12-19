/**
 * PLACEHOLDER API ENDPOINT MAP — PENDING SPRING BOOT BACKEND CONFIRMATION.
 * Do NOT assume these paths exist on the backend yet.
 * Update paths here once the backend developer confirms the final API contract.
 */
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    FORGOT_PASSWORD: '/auth/forgot-password',
  },
  FARMER: {
    PROFILE: '/farmers/me',
    FIELDS: '/farmers/me/fields',
    FIELD_BY_ID: (id: string) => `/farmers/me/fields/${id}`,
    WORK_VERIFICATION: (jobId: string) => `/farmers/jobs/${jobId}/verify`,
  },
  OPERATOR: {
    JOBS: '/operators/me/jobs',
    JOB_BY_ID: (id: string) => `/operators/me/jobs/${id}`,
    START_JOB: (id: string) => `/operators/me/jobs/${id}/start`,
    COMPLETE_JOB: (id: string) => `/operators/me/jobs/${id}/complete`,
    BREAKDOWNS: '/operators/me/breakdowns',
    MAINTENANCE: '/operators/me/maintenance',
    MAINTENANCE_BY_ID: (id: string) => `/operators/me/maintenance/${id}`,
  },
  OWNER: {
    OPERATORS: '/owners/me/operators',
    OPERATOR_BY_ID: (id: string) => `/owners/me/operators/${id}`,
    SHORTAGES: '/owners/me/shortages',
    CONFLICTS: '/owners/me/conflicts',
    BREAKDOWNS: '/owners/me/breakdowns',
    MAINTENANCE: '/owners/me/maintenance',
    ANALYTICS: '/owners/me/analytics',
  },
  ADMIN: {
    USERS: '/admin/users',
    USER_BY_ID: (id: string) => `/admin/users/${id}`,
    OWNER_REQUESTS: '/admin/owner-requests',
    OWNER_REQUEST_REVIEW: (id: string) => `/admin/owner-requests/${id}/review`,
    AUDIT_LOGS: '/admin/audit-logs',
    SETTINGS: '/admin/settings',
    MONITORING: '/admin/monitoring',
  },
  EQUIPMENT: {
    BASE: '/equipment',
    BY_ID: (id: string) => `/equipment/${id}`,
  },
  BOOKINGS: {
    BASE: '/bookings',
    BY_ID: (id: string) => `/bookings/${id}`,
    GROUP: '/bookings/groups',
    APPROVE: (id: string) => `/bookings/${id}/approve`,
    REJECT: (id: string) => `/bookings/${id}/reject`,
    ASSIGN: (id: string) => `/bookings/${id}/assign`,
  },
  PAYMENTS: {
    BASE: '/payments',
    INVOICES: '/invoices',
    INVOICE_BY_ID: (id: string) => `/invoices/${id}`,
  },
} as const;
