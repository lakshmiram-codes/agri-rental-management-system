# AgriRent Backend — API Contract

**Base URL:** `http://localhost:8080/api`  
**Total Implemented Endpoints:** **98** across **16** REST controllers  
**API Spec / Swagger UI:** `http://localhost:8080/v3/api-docs` | `http://localhost:8080/swagger-ui.html`  
**Content Type:** `application/json`  
**Authentication:** Stateless JWT Bearer (`Authorization: Bearer <accessToken>`)  
**CORS Default Allowed Origin:** `http://localhost:5173` (configured via `CORS_ALLOWED_ORIGINS`)  
**Timestamp Format:** ISO-8601 UTC (`TIMESTAMP WITH TIME ZONE` / `java.time.Instant`)  
**Money Format:** Decimal scale `2` (`BigDecimal`, `RoundingMode.HALF_UP`, PostgreSQL `NUMERIC(14,2)`)

> **Honest Integration Disclosures**
> - **Password Reset (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`):** Honestly returns **`501 Not Implemented`** because no email/SMS delivery provider is configured.
> - **Payments & Billing:** **Manual tracking only (`TRACKING_ONLY_NO_GATEWAY`).** No real bank, UPI, card, or payment-gateway integration exists.
> - **Location & GPS:** **Text-based only (`gpsConfigured: false`, `locationMode: "TEXT_ONLY"`).** No GPS coordinates, maps SDK, or distance calculations exist.
> - **Maintenance Blocking Precision:** `maintenance_tasks` uses calendar `DATE` fields (`FULL_DAY_UTC_DATE` precision).
> - **Notifications:** In-app DB persistence via `notifications` table after transaction commit (`AFTER_COMMIT`). No email/SMS/push notifications are sent.
> - **Rate Limiter:** `LoginRateLimiter` is in-memory (single-instance). Multi-node production deployments should use Redis or an API gateway/WAF.

---

## 1. Standard Response Envelopes

### Success (`ApiResponse<T>`)
```json
{
  "success": true,
  "message": "Human-readable summary",
  "data": {}
}
```

### Error (`ApiError` — matches frontend `apiClient.ts`)
```json
{
  "success": false,
  "message": "Human-readable error message",
  "data": null,
  "statusCode": 400,
  "errors": {
    "fieldName": "Validation message"
  }
}
```
- `errors` is a `Map<String, String>` (`Record<string, string>` in TypeScript). Stack traces, SQL internals, passwords, and tokens are never returned.

### Pagination (`PaginatedResponse<T>`)
```json
{
  "items": [],
  "total": 0,
  "page": 0,
  "pageSize": 10,
  "totalPages": 0
}
```
- Zero-indexed `page` (`>= 0`). `size` is clamped to `1..100` on the backend.

### Standard HTTP Status Codes
- `200 OK` / `201 Created` — success
- `400 Bad Request` — Bean Validation failures, malformed JSON, invalid parameters/dates/sortBy, missing required role-specific fields
- `401 Unauthorized` — missing/expired/revoked JWT, invalid credentials, inactive/pending/rejected account login
- `403 Forbidden` — wrong role, public `ADMIN` registration attempt, unapproved/inactive owner business, `ADMIN`/`OPERATOR` accessing private vendor financials
- `404 Not Found` — resource missing OR owned by another farmer/owner/operator (prevents cross-tenant enumeration)
- `405 Method Not Allowed` — unsupported HTTP method (e.g., `DELETE /api/admin/audit-logs`)
- `409 Conflict` — duplicate email/phone/GST/license/invoice/payment reference/group member, invalid state transition, overlap/shortage, unsafe quantity/location deletion, self-lockout/last-admin protection
- `429 Too Many Requests` — login rate limit exceeded (default: 5 failed attempts / 60s per `ip|identifier`)
- `501 Not Implemented` — unconfigured password-reset delivery
- `500 Internal Server Error` — unexpected error (masked message)

---

## 2. State Machines & Controlled Enums

- **`UserRole`:** `FARMER | OPERATOR | OWNER | ADMIN`
- **`AccountStatus`:** `ACTIVE | INACTIVE | PENDING_APPROVAL | REJECTED`
- **`ApprovalStatus`:** `PENDING | APPROVED | REJECTED`
- **`EquipmentCategory`:** `TRACTOR | HARVESTER | ROTAVATOR | SEED_DRILL | SPRAYER | PLOUGH | THRESHER | CULTIVATOR | OTHER`
- **`EquipmentAvailability`:** `AVAILABLE | BOOKED | IN_USE | MAINTENANCE | UNAVAILABLE`
- **`MaintenanceCondition`:** `EXCELLENT | GOOD | NEEDS_SERVICE | OUT_OF_ORDER`
- **`PricingUnit`:** `PER_HOUR | PER_ACRE | PER_DAY`
- **`BookingType`:** `INDIVIDUAL | GROUP`
- **`BookingStatus`:** `PENDING | APPROVED | REJECTED | SCHEDULED | ASSIGNED | IN_PROGRESS | COMPLETED | VERIFIED | DISPUTED | CANCELLED`
  - **Reserving statuses protected by PostgreSQL `V2` `excl_bookings_no_overlap`:** `APPROVED`, `SCHEDULED`, `ASSIGNED`, `IN_PROGRESS` (half-open `[start, end)`).
  - **Allowed transitions (`BookingStateMachine`):**
    - `PENDING → APPROVED | REJECTED | CANCELLED`
    - `APPROVED → SCHEDULED | ASSIGNED | CANCELLED`
    - `SCHEDULED → ASSIGNED | IN_PROGRESS | CANCELLED`
    - `ASSIGNED → IN_PROGRESS | CANCELLED`
    - `IN_PROGRESS → COMPLETED | DISPUTED`
    - `COMPLETED → VERIFIED | DISPUTED`
    - `DISPUTED → VERIFIED | COMPLETED | CANCELLED`
    - `REJECTED`, `VERIFIED`, `CANCELLED` → terminal
- **`GroupBookingStatus`:** `FORMING | REQUESTED | CONFIRMED | COMPLETED | CANCELLED` (`CONFIRMED` applies strictly to group bookings, not individual bookings)
- **`GroupMemberStatus`:** `INVITED | CONFIRMED | DECLINED | REMOVED`
- **`OperatorAvailability`:** `AVAILABLE | ON_JOB | ON_LEAVE | INACTIVE`
- **`JobStatus`:** `ASSIGNED | IN_PROGRESS | COMPLETED | CANCELLED`
- **`WorkVerificationStatus`:** `PENDING_REVIEW | VERIFIED | DISPUTED`
- **`DisputeStatus`:** `OPEN | UNDER_REVIEW | RESOLVED | REJECTED`
- **`ShortageStatus`:** `OPEN | WAITLISTED | ALTERNATIVE_SUGGESTED | RESOLVED`
- **`WaitlistStatus`:** `WAITING | NOTIFIED | CONVERTED | CANCELLED | EXPIRED`
- **`ConflictStatus`:** `DETECTED | ALTERNATIVE_PROPOSED | RESOLVED`
- **`BreakdownSeverity`:** `LOW | MEDIUM | HIGH | CRITICAL`
- **`BreakdownStatus`:** `REPORTED → UNDER_REVIEW → MAINTENANCE_ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED` (also `UNDER_REVIEW → RESOLVED|CLOSED`, `MAINTENANCE_ASSIGNED → RESOLVED`; `CLOSED` terminal)
- **`MaintenanceTaskStatus`:** `SCHEDULED → IN_PROGRESS|COMPLETED|CANCELLED`, `IN_PROGRESS → COMPLETED|CANCELLED` (`COMPLETED`/`CANCELLED` terminal)
- **`InvoiceStatus`:** `ISSUED | PARTIALLY_PAID | PAID | OVERDUE | CANCELLED`
- **`PaymentStatus`:** `PENDING | PARTIALLY_PAID | PAID | FAILED | OVERDUE | REFUNDED`
- **`PaymentMethod`:** `UPI | BANK_TRANSFER | CASH | CARD | CREDIT` (`CREDIT` rejected on `/api/payments/record`; use `createCreditRecord=true` on invoice creation)
- **`CreditStatus`:** `OPEN | PARTIALLY_SETTLED | SETTLED | OVERDUE`
- **`NotificationType`:** `BOOKING | JOB | MAINTENANCE | BREAKDOWN | PAYMENT | INVOICE | APPROVAL | SYSTEM`
- **`AuditActionStatus`:** `SUCCESS | WARNING | FAILED`

---

## 3. Complete Endpoint Inventory (98 Endpoints)

### 3.1 Authentication — `AuthController` (7)
| Method | Path | Auth | Request / Key Validation | Response |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | `RegisterRequest`: `role` (`FARMER\|OPERATOR\|OWNER`, **`ADMIN` → `403`**), `fullName`, `email`, `phone`, `password` (8–128), `confirmPassword?`, role fields (`licenseNumber` required for `OPERATOR`; `businessName`/`businessAddress`/`serviceArea` required for `OWNER`) | `201` `ApiResponse<UserResponse>` (`OWNER` starts `PENDING_APPROVAL`, no auto-login) |
| `POST` | `/api/auth/login` | Public (rate-limited) | `LoginRequest`: `identifier` (email or phone, normalized), `password`, `rememberMe` | `200` `ApiResponse<AuthResponse>` (`user`, `token`, `accessToken`, `refreshToken`, `expiresAt`, `refreshExpiresAt`, `isMockSession: false`); generic `401` on failure |
| `POST` | `/api/auth/refresh` | Public | `RefreshTokenRequest`: `refreshToken` | `200` `ApiResponse<AuthResponse>` (rotates token; reuse of revoked token revokes all active tokens + logs `WARNING` + `401`) |
| `POST` | `/api/auth/logout` | Authenticated | Optional `LogoutRequest`: `{ refreshToken? }` | `200` `ApiResponse<Void>` (revokes access `jti` + refresh token(s)) |
| `GET` | `/api/auth/me` | Authenticated | — | `200` `ApiResponse<UserResponse>` (never includes `passwordHash`) |
| `POST` | `/api/auth/forgot-password` | Public | `ForgotPasswordRequest`: `identifier` | **`501 Not Implemented`** (no email/SMS provider configured) |
| `POST` | `/api/auth/reset-password` | Public | `ResetPasswordRequest`: `token`, `newPassword` | **`501 Not Implemented`** (no email/SMS provider configured) |

### 3.2 Farmer — `FarmerController` (10)
*Class-level `@PreAuthorize("hasRole('FARMER')")`. Identity derived strictly from JWT principal.*
| Method | Path | Request / Params | Response |
|---|---|---|---|
| `GET` | `/api/farmers/me` | — | `200` `FarmerProfileResponse` (includes live computed `pendingCredit` from `credit_records`) |
| `PUT` | `/api/farmers/me` | `UpdateFarmerProfileRequest`: `fullName`, `village?`, `district?`, `state?`, `avatarUrl?` | `200` `FarmerProfileResponse` (cannot alter `creditLimit`/`role`/`status`) |
| `GET` | `/api/farmers/me/fields` | — | `200` `List<FarmerFieldResponse>` (active fields only) |
| `POST` | `/api/farmers/me/fields` | `FarmerFieldRequest`: `fieldName`, `village`, `district`, `state?`, `landArea > 0`, `areaUnit?`, `soilType?`, `cropType?`, `locationDescription?`, `landmark?`, `notes?` | `201` `FarmerFieldResponse` |
| `GET` | `/api/farmers/me/fields/{fieldId}` | — | `200` `FarmerFieldResponse` (`404` if other farmer / inactive) |
| `PUT` | `/api/farmers/me/fields/{fieldId}` | `FarmerFieldRequest` | `200` `FarmerFieldResponse` |
| `DELETE` | `/api/farmers/me/fields/{fieldId}` | — | `200` soft-deletes (`active = false`) |
| `GET` | `/api/farmers/me/bookings` | `page=0`, `size=10` | `200` `PaginatedResponse<FarmerBookingSummaryResponse>` |
| `GET` | `/api/farmers/me/invoices` | `page=0`, `size=10` | `200` `PaginatedResponse<FarmerInvoiceSummaryResponse>` |
| `GET` | `/api/farmers/me/payments` | `page=0`, `size=10` | `200` `PaginatedResponse<FarmerPaymentSummaryResponse>` |

### 3.3 Equipment Marketplace — `EquipmentController` (4)
*Public `GET` only (`SecurityConfig`). Exposes only active equipment from active, `APPROVED` owner businesses with `ACTIVE` owner users.*
| Method | Path | Params | Response |
|---|---|---|---|
| `GET` | `/api/equipment` | `search`, `category`, `location`, `minPrice`, `maxPrice`, `availability`, `sortBy` (`name\|price_asc\|price_desc\|newest`), `page=0`, `size=8` (max `100`) | `200` `PaginatedResponse<EquipmentResponse>` (`gpsConfigured: false`, `locationMode: "TEXT_ONLY"`) |
| `GET` | `/api/equipment/categories` | — | `200` `List<EquipmentCategoryResponse>` |
| `GET` | `/api/equipment/{id}` | — | `200` `EquipmentResponse` (`404` if ineligible/inactive) |
| `GET` | `/api/equipment/{id}/availability` | `startDateTime?`, `endDateTime?` (ISO-8601 UTC) | `200` `EquipmentAvailabilityResponse` (`reservationGuarantee: false`, `distanceStatus: "UNAVAILABLE_NO_GPS_CONFIGURED"`) |

### 3.4 Owner Equipment — `OwnerEquipmentController` (6)
*`@PreAuthorize("hasRole('OWNER')")` + approved active business + ownership check on every call.*
| Method | Path | Request | Response |
|---|---|---|---|
| `GET` | `/api/owner/equipment` | — | `200` `List<EquipmentResponse>` |
| `POST` | `/api/owner/equipment` | `EquipmentRequest`: `name`, `category`, `model`, `rentalPrice > 0`, `pricingUnit`, `location`, `quantityTotal >= 1`, optional fields | `201` `EquipmentResponse` |
| `GET` | `/api/owner/equipment/{id}` | — | `200` `EquipmentResponse` (`404` cross-owner) |
| `PUT` | `/api/owner/equipment/{id}` | `EquipmentRequest` | `200` `EquipmentResponse` (`409` if `quantityTotal` < highest active allocated unit) |
| `PATCH` | `/api/owner/equipment/{id}/availability` | `UpdateEquipmentAvailabilityRequest`: `availability`, `quantityAvailable?` | `200` `EquipmentResponse` |
| `DELETE` | `/api/owner/equipment/{id}` | — | `200` soft-deletes (`active = false`, `UNAVAILABLE`, `quantityAvailable = 0`) |

### 3.5 Bookings — `BookingController` (4) & `OwnerBookingController` (4)
| Method | Path | Auth | Request / Params | Response |
|---|---|---|---|---|
| `POST` | `/api/bookings` | `FARMER` | `CreateBookingRequest`: `equipmentId`, `fieldId?` or `fieldLocation`, `startDateTime`, `endDateTime`, `landArea > 0`, `areaUnit?`, `instructions?` | `201` `BookingResponse` (always starts `PENDING`; records `ShortageAlert` if unavailable) |
| `GET` | `/api/bookings` | `FARMER \| OWNER` | `status?`, `page=0`, `size=10` | `200` `PaginatedResponse<BookingResponse>` |
| `GET` | `/api/bookings/{id}` | `FARMER \| OWNER` | — | `200` `BookingResponse` (`404` unauthorized) |
| `PATCH` | `/api/bookings/{id}/cancel` | `FARMER \| OWNER` | — | `200` `BookingResponse` (state-machine checked) |
| `GET` | `/api/owner/bookings` | `OWNER` (approved) | `status?`, `page=0`, `size=10` | `200` `PaginatedResponse<BookingResponse>` |
| `PATCH` | `/api/owner/bookings/{id}/approve` | `OWNER` (approved) | — | `200` `BookingResponse` (`PESSIMISTIC_WRITE` + unit-slot allocation; `409` + commits `ShortageAlert` if full) |
| `PATCH` | `/api/owner/bookings/{id}/reject` | `OWNER` (approved) | `RejectBookingRequest`: `reason` | `200` `BookingResponse` (`PENDING → REJECTED`) |
| `PATCH` | `/api/owner/bookings/{id}/schedule` | `OWNER` (approved) | `ScheduleBookingRequest?`: `startDateTime?`, `endDateTime?`, `note?` | `200` `BookingResponse` (`APPROVED → SCHEDULED` + overlap check) |

### 3.6 Group Bookings — `GroupBookingController` (5)
*Single-reservation shared booking model; exact `BigDecimal` proportional share with remainder assigned to last active member.*
| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| `POST` | `/api/group-bookings` | `FARMER` | `CreateGroupBookingRequest`: `groupName`, `equipmentId`, `leaderFieldId?`, `leaderLandArea > 0`, `scheduledStartDateTime`, `scheduledEndDateTime`, `notes?` | `201` `GroupBookingResponse` (leader added automatically) |
| `GET` | `/api/group-bookings` | `FARMER \| OWNER` | — | `200` `List<GroupBookingResponse>` (leader/member/target owner only) |
| `GET` | `/api/group-bookings/{id}` | `FARMER \| OWNER` | — | `200` `GroupBookingResponse` (`404` outsider) |
| `POST` | `/api/group-bookings/{id}/members` | Leader `FARMER` | `AddGroupMemberRequest`: `farmerId?`, `fieldId?`, `memberName`, `phone`, `village`, `district?`, `landArea > 0` | `201` `GroupBookingResponse` (`409` duplicate phone/farmer) |
| `DELETE` | `/api/group-bookings/{id}/members/{memberId}` | Leader `FARMER` | — | `200` `GroupBookingResponse` (`400` if removing leader; shares recalculated) |

### 3.7 Operator Jobs & Breakdowns — `OperatorController` (8)
*`@PreAuthorize("hasRole('OPERATOR')")`. Strict `findByIdAndOperatorId` ownership checks.*
| Method | Path | Request | Response |
|---|---|---|---|
| `GET` | `/api/operator/me` | — | `200` `OperatorProfileResponse` |
| `GET` | `/api/operator/jobs` | — | `200` `List<JobResponse>` |
| `GET` | `/api/operator/jobs/{id}` | — | `200` `JobResponse` (`404` other operator) |
| `PATCH` | `/api/operator/jobs/{id}/start` | — | `200` `JobResponse` (`ASSIGNED → IN_PROGRESS`, operator → `ON_JOB`) |
| `PATCH` | `/api/operator/jobs/{id}/progress` | `UpdateJobProgressRequest`: `progressPercent` (`0..100`) | `200` `JobResponse` |
| `POST` | `/api/operator/jobs/{id}/complete` | `CompleteJobRequest`: `workingHours > 0`, `startMeterReading >= 0`, `endMeterReading >= startMeterReading`, `areaCovered > 0`, `dieselConsumptionLiters >= 0`, `workNotes?`, `evidenceReferences[]?` | `200` `JobResponse` (`COMPLETED`, `progressPercent=100`, operator → `AVAILABLE`) |
| `POST` | `/api/operator/breakdowns` | `CreateBreakdownReportRequest`: `equipmentId`, `relatedJobId?`, `affectedBookingId?`, `breakdownDate?`, `issueTitle`, `description`, `severity` | `201` `BreakdownReportResponse` (`HIGH`/`CRITICAL` sets equipment `MAINTENANCE`) |
| `GET` | `/api/operator/breakdowns` | — | `200` `List<BreakdownReportResponse>` |

### 3.8 Owner Operators & Assignment — `OwnerOperatorController` (7)
*`@PreAuthorize("hasRole('OWNER')")` + approved business + same-business enforcement.*
| Method | Path | Request | Response |
|---|---|---|---|
| `GET` | `/api/owner/operators` | — | `200` `List<OperatorProfileResponse>` |
| `POST` | `/api/owner/operators` | `CreateOperatorRequest` | `201` `OperatorProfileResponse` |
| `GET` | `/api/owner/operators/{id}` | — | `200` `OperatorProfileResponse` (`404` cross-owner) |
| `PUT` | `/api/owner/operators/{id}` | `UpdateOperatorRequest` | `200` `OperatorProfileResponse` |
| `DELETE` | `/api/owner/operators/{id}` | — | `200` deactivates operator + user (`409` if `ON_JOB`) |
| `POST` | `/api/owner/jobs/{jobId}/assign-operator` | `AssignOperatorRequest`: `operatorId` | `200` `JobResponse` |
| `POST` | `/api/owner/bookings/{bookingId}/assign-operator` | `AssignOperatorRequest`: `operatorId` | `200` `JobResponse` (creates `Job` if needed, transitions booking to `ASSIGNED`) |

### 3.9 Work Verification & Disputes — `WorkVerificationController` (4)
| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| `GET` | `/api/bookings/{id}/verification` | `FARMER \| OWNER` | — | `200` `WorkVerificationResponse` |
| `POST` | `/api/bookings/{id}/verify` | `FARMER` only | `VerifyWorkRequest?`: `notes?` | `200` `WorkVerificationResponse` (`COMPLETED → VERIFIED`) |
| `POST` | `/api/bookings/{id}/disputes` | `FARMER` only | `RaiseDisputeRequest`: `reason` | `201` `WorkDisputeResponse` (`OPEN`, booking → `DISPUTED`) |
| `GET` | `/api/bookings/{id}/disputes` | `FARMER \| OWNER` | — | `200` `List<WorkDisputeResponse>` |

### 3.10 Owner Business & Analytics — `OwnerBusinessController` (6)
*`@PreAuthorize("hasRole('OWNER')")` + approved business.*
| Method | Path | Request / Params | Response |
|---|---|---|---|
| `GET` | `/api/owner/business` | — | `200` `OwnerBusinessResponse` |
| `PUT` | `/api/owner/business` | `UpdateBusinessRequest`: `businessName`, `businessAddress`, `gstOrRegNumber?`, `serviceArea` | `200` `OwnerBusinessResponse` (approval/active protected) |
| `GET` | `/api/owner/locations` | — | `200` `List<BusinessLocationResponse>` (text-only, zero GPS) |
| `POST` | `/api/owner/locations` | `BusinessLocationRequest`: `locationName`, `village`, `district`, `state`, `addressDescription?`, `primary?` | `201` `BusinessLocationResponse` |
| `DELETE` | `/api/owner/locations/{locationId}` | — | `200` soft-deletes (`409` if referenced by active equipment) |
| `GET` | `/api/owner/analytics` | `fromDate?`, `toDate?` (ISO date) | `200` `OwnerAnalyticsResponse` (single-table queries; zero join duplication) |

### 3.11 Owner Shortages, Waitlist & Conflicts — `OwnerSchedulingController` (6)
*`@PreAuthorize("hasRole('OWNER')")` + approved business.*
| Method | Path | Request / Params | Response |
|---|---|---|---|
| `GET` | `/api/owner/shortages` | `status?` | `200` `List<ShortageAlertResponse>` |
| `GET` | `/api/owner/waitlist` | `status?` | `200` `List<WaitlistEntryResponse>` |
| `POST` | `/api/owner/waitlist/{id}/resolve` | `ResolveWaitlistRequest`: `action` (`NOTIFY\|CONVERT_TO_PENDING\|CANCEL`), `notes?` | `200` `WaitlistEntryResponse` (locked; conversion creates `PENDING`, never auto-confirms) |
| `GET` | `/api/owner/booking-conflicts` | `status?` | `200` `List<BookingConflictResponse>` (canonical `booking_a_id < booking_b_id`) |
| `GET` | `/api/owner/booking-conflicts/{id}/alternatives` | — | `200` `ConflictAlternativesResponse` (`suggestionsOnly: true`, `FULL_DAY_UTC_DATE`) |
| `POST` | `/api/owner/booking-conflicts/{id}/resolve` | `ResolveConflictRequest`: `resolutionNotes`, `bookingIdToReschedule?`, `newStartDateTime?`, `newEndDateTime?` | `200` `BookingConflictResponse` |

### 3.12 Breakdowns & Maintenance — `OperatorMaintenanceController` (2) & `OwnerMaintenanceController` (6)
| Method | Path | Auth | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/operator/maintenance-tasks` | `OPERATOR` | — | `200` `List<MaintenanceTaskResponse>` |
| `PATCH` | `/api/operator/maintenance-tasks/{id}` | `OPERATOR` (assigned) | `UpdateMaintenanceTaskRequest` | `200` `MaintenanceTaskResponse` (append-only `maintenance_records`) |
| `GET` | `/api/owner/breakdowns` | `OWNER` (approved) | `status?` | `200` `List<BreakdownDetailResponse>` |
| `GET` | `/api/owner/breakdowns/{id}` | `OWNER` (approved) | — | `200` `BreakdownDetailResponse` (includes `affectedBookings`) |
| `PATCH` | `/api/owner/breakdowns/{id}/review` | `OWNER` (approved) | `ReviewBreakdownRequest`: `status`, `replacementEquipmentId?`, `expectedAvailabilityDate?`, `resolutionNotes?` | `200` `BreakdownDetailResponse` |
| `POST` | `/api/owner/maintenance-tasks` | `OWNER` (approved) | `CreateMaintenanceTaskRequest` | `201` `MaintenanceTaskResponse` |
| `GET` | `/api/owner/maintenance-tasks` | `OWNER` (approved) | — | `200` `List<MaintenanceTaskResponse>` |
| `PATCH` | `/api/owner/maintenance-tasks/{id}` | `OWNER` (approved) | `UpdateMaintenanceTaskRequest` | `200` `MaintenanceTaskResponse` |

### 3.13 Billing, Invoices & Payments — `BillingController` (7)
*Tracking only — zero external gateways. `ADMIN` and `OPERATOR` are strictly denied (`403`) from private vendor financial records.*
| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| `GET` | `/api/owner/invoices` | `OWNER` (approved) | — | `200` `List<InvoiceResponse>` |
| `GET` | `/api/owner/payments` | `OWNER` (approved) | — | `200` `List<PaymentResponse>` |
| `GET` | `/api/owner/credit-records` | `OWNER` (approved) | — | `200` `List<CreditRecordResponse>` |
| `POST` | `/api/invoices` | `OWNER` (approved) | `CreateInvoiceRequest`: `bookingId`, `issueDate?`, `dueDate?`, `lineItems[]`, `extraCharges?`, `taxAmount?`, `notes?`, `createCreditRecord` | `201` `InvoiceResponse` (totals computed server-side; `UNIQUE(booking_id)`) |
| `GET` | `/api/invoices/{id}` | `OWNER \| FARMER` | — | `200` `InvoiceResponse` (`ADMIN`/`OPERATOR` → `403`) |
| `POST` | `/api/payments/record` | `OWNER` (approved) | `RecordPaymentRequest`: `invoiceId`, `amount > 0`, `method` (not `CREDIT`), `paymentReference?`, `externalReference?`, `paidAt?`, `notes?` | `201` `PaymentResponse` (`PESSIMISTIC_WRITE` lock on invoice; rejects overpayment) |
| `GET` | `/api/payments/{id}` | `OWNER \| FARMER` | — | `200` `PaymentResponse` (`ADMIN`/`OPERATOR` → `403`) |

### 3.14 Admin & Audit — `AdminController` (12)
*`@PreAuthorize("hasRole('ADMIN')")` + DB active-admin check on every service call. Private vendor financial data strictly excluded.*
| Method | Path | Request / Params | Response |
|---|---|---|---|
| `GET` | `/api/admin/dashboard` | — | `200` `AdminDashboardResponse` (`financialDataExcluded: true`) |
| `GET` | `/api/admin/users` | `role?`, `status?`, `page=0`, `size=20` | `200` `PaginatedResponse<UserResponse>` |
| `GET` | `/api/admin/users/{id}` | — | `200` `UserResponse` |
| `PATCH` | `/api/admin/users/{id}/status` | `UpdateUserStatusRequest`: `status` | `200` `UserResponse` (`409` self-disable / last admin) |
| `PATCH` | `/api/admin/users/{id}/role` | `UpdateUserRoleRequest`: `role` | `200` `UserResponse` (`409` self-demotion / last admin) |
| `GET` | `/api/admin/owner-approvals` | `status?` | `200` `List<OwnerApprovalResponse>` |
| `PATCH` | `/api/admin/owner-approvals/{ownerId}/approve` | `ReviewOwnerApprovalRequest?` | `200` `OwnerApprovalResponse` |
| `PATCH` | `/api/admin/owner-approvals/{ownerId}/reject` | `ReviewOwnerApprovalRequest?` | `200` `OwnerApprovalResponse` |
| `GET` | `/api/admin/platform-monitoring` | — | `200` `PlatformMonitoringResponse` (`financialDataExcluded: true`, `gpsConfigured: false`) |
| `GET` | `/api/admin/audit-logs` | `page=0`, `size=20` | `200` `PaginatedResponse<AuditLogResponse>` (read-only) |
| `GET` | `/api/admin/settings` | — | `200` `PlatformSettingsResponse` (`id = 1`) |
| `PUT` | `/api/admin/settings` | `UpdatePlatformSettingsRequest` | `200` `PlatformSettingsResponse` |

---

## 4. Frontend Reconciliation (`frontend/src/services/endpoints.ts`)

Read-only comparison against the frontend's placeholder `API_ENDPOINTS` map (frontend was **not** modified).

### Matching Paths (16 exact + 1 split-action resource)
- `/auth/login`, `/auth/register`, `/auth/logout`, `/auth/me`, `/auth/forgot-password` *(returns `501`)*
- `/farmers/me`, `/farmers/me/fields`, `/farmers/me/fields/{id}`
- `/equipment`, `/equipment/{id}`
- `/bookings`, `/bookings/{id}`
- `/invoices/{id}`
- `/admin/users`, `/admin/users/{id}` *(note: backend splits PATCH into `/status` and `/role`)*, `/admin/audit-logs`, `/admin/settings`

### Mismatched Paths (Requires Frontend `endpoints.ts` Update During Integration)
| Frontend Placeholder (`endpoints.ts`) | Actual Backend Path | Notes |
|---|---|---|
| `POST /farmers/jobs/{jobId}/verify` | `POST /api/bookings/{id}/verify` (+ `POST /api/bookings/{id}/disputes`) | Keyed by `bookingId`, not `jobId` |
| `/operators/me/jobs`, `/{id}`, `/start`, `/complete` | `/api/operator/jobs`, `/{id}`, `PATCH .../start`, `PATCH .../progress`, `POST .../complete` | Singular `/operator`, HTTP method `PATCH` for `start` |
| `/operators/me/breakdowns` | `/api/operator/breakdowns` | Singular `/operator` |
| `/operators/me/maintenance`, `/{id}` | `/api/operator/maintenance-tasks`, `/{id}` | Singular `/operator`, `-tasks` suffix |
| `/owners/me/operators`, `/{id}` | `/api/owner/operators`, `/{id}` | Singular `/owner` |
| `/owners/me/shortages` | `/api/owner/shortages` | Singular `/owner` |
| `/owners/me/conflicts` | `/api/owner/booking-conflicts` | Renamed |
| `/owners/me/breakdowns` | `/api/owner/breakdowns` | Singular `/owner` |
| `/owners/me/maintenance` | `/api/owner/maintenance-tasks` | Singular `/owner`, `-tasks` suffix |
| `/owners/me/analytics` | `/api/owner/analytics` | Singular `/owner` |
| `/admin/owner-requests`, `/{id}/review` | `/api/admin/owner-approvals`, `/{ownerId}/approve\|reject` | Split approve/reject actions |
| `/admin/monitoring` | `/api/admin/platform-monitoring` | Renamed |
| `/bookings/groups` | `/api/group-bookings` | Top-level resource |
| `POST /bookings/{id}/approve\|reject\|assign` | `PATCH /api/owner/bookings/{id}/approve\|reject\|schedule`, `POST /api/owner/bookings/{bookingId}/assign-operator` | Owner-prefixed + `PATCH` |
| `GET/POST /payments`, `GET /invoices` | `GET /api/owner/payments\|invoices\|credit-records`, `POST /api/invoices`, `POST /api/payments/record`, `GET /api/payments/{id}` | Separated read/write + RBAC |
| `POST/PUT/DELETE /equipment` | `POST/PUT/PATCH/DELETE /api/owner/equipment` | Owner-prefixed for writes |

### Backend Endpoints Not Yet Listed in `endpoints.ts`
- `POST /api/auth/refresh`, `POST /api/auth/reset-password`
- `GET /api/farmers/me/bookings|invoices|payments`
- `GET /api/equipment/categories`, `GET /api/equipment/{id}/availability`
- `PATCH /api/bookings/{id}/cancel`, `GET /api/owner/bookings`, `PATCH /api/owner/bookings/{id}/schedule`
- `GET /api/group-bookings`, `GET /api/group-bookings/{id}`, `POST/DELETE /api/group-bookings/{id}/members`
- `GET /api/operator/me`, `PATCH /api/operator/jobs/{id}/progress`, `POST /api/owner/jobs/{jobId}/assign-operator`
- `GET /api/bookings/{id}/verification`, `GET /api/bookings/{id}/disputes`
- `GET/PUT /api/owner/business`, `GET/POST/DELETE /api/owner/locations`
- `GET /api/owner/waitlist`, `POST /api/owner/waitlist/{id}/resolve`, `GET /api/owner/booking-conflicts/{id}/alternatives`, `POST /api/owner/booking-conflicts/{id}/resolve`
- `GET /api/admin/dashboard`

### Known Frontend Payload / Enum Gaps to Coordinate
- **Auth:** Backend returns `{ user, token, accessToken, refreshToken, expiresAt, refreshExpiresAt, isMockSession: false }`; frontend currently expects `AuthSession` without refresh tokens.
- **Enums:** Frontend `BookingStatus` omits `ASSIGNED`; `PaymentStatus` uses `PARTIAL` vs backend `PARTIALLY_PAID` (backend includes both `PARTIALLY_PAID` and `OVERDUE`); `BreakdownStatus` omits `CLOSED`.
- **Standalone invoice discount:** Existing `invoices` schema has no `discount_amount` column (`total_amount = subtotal + extra_charges + tax_amount`).
- **Missing endpoints not implemented (by design):** Notification read/list endpoints (`GET /api/notifications`, `PATCH /api/notifications/{id}/read`) are not part of the approved endpoint scope yet; notifications are persisted in `notifications` table.
