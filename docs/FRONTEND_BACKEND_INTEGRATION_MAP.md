# AgriRent Frontend ↔ Backend Integration Mapping

**Verified Against:** Spring Boot 3.4.5 backend (`backend/src/main/java/com/agrirent/controller/*.java`, `dto/**/*.java`, `common/enums/*.java`, `service/BookingStateMachine.java`)  
**Base URL:** `http://localhost:8080/api` (`VITE_API_BASE_URL`)  
**Total Backend Endpoints:** 98 across 16 REST controllers  
**Last Reconciled:** Module 1 (Phase 3)

> **Intentionally Unsupported / Unconfigured Backend Features**
> - **Password Reset (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`):** Returns `501 Not Implemented` (no email/SMS delivery provider configured).
> - **Payment Gateway:** Manual tracking only (`TRACKING_ONLY_NO_GATEWAY`). No live UPI/card/bank gateway exists. `CREDIT` is rejected on `POST /api/payments/record` (use `createCreditRecord: true` on `POST /api/invoices`).
> - **GPS / Maps / Distance:** Text-only locations (`gpsConfigured: false`, `locationMode: "TEXT_ONLY"`).
> - **Notifications API:** `GET /api/notifications` and mark-read endpoints are out of scope and do not exist on the backend.

---

## 1. Standard Envelopes & Error Contract

| Envelope | TypeScript Type | Backend Class | Notes |
|---|---|---|---|
| Success | `ApiResponse<T>` | `com.agrirent.common.response.ApiResponse<T>` | `{ success: true, message: string, data: T }` |
| Error | `ApiError` | `com.agrirent.common.response.ApiError` | `{ success: false, message: string, data: null, statusCode: number, errors: Record<string, string> }` |
| Pagination | `PaginatedResponse<T>` | `com.agrirent.common.response.PaginatedResponse<T>` | `{ items: T[], total: number, page: number, pageSize: number, totalPages: number }` (`page` is 0-indexed) |

---

## 2. Enum Reconciliation Summary

| Enum | Frontend Status Before | Backend Canonical Values | Action Taken |
|---|---|---|---|
| `BookingStatus` | Missing `ASSIGNED` | `PENDING`, `APPROVED`, `REJECTED`, `SCHEDULED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `VERIFIED`, `DISPUTED`, `CANCELLED` | Added `ASSIGNED` to `BookingStatus` |
| `PaymentStatus` | Used `PARTIAL`, missing `PARTIALLY_PAID` & `FAILED` | `PENDING`, `PARTIALLY_PAID`, `PAID`, `FAILED`, `OVERDUE`, `REFUNDED` | Added `PARTIALLY_PAID` & `FAILED` (kept `PARTIAL` temporarily for mock compatibility) |
| `BreakdownStatus` | Missing `IN_PROGRESS` & `CLOSED` | `REPORTED`, `UNDER_REVIEW`, `MAINTENANCE_ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` | Added `IN_PROGRESS` & `CLOSED` |
| `InvoiceStatus` | Missing `CANCELLED` | `ISSUED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `CANCELLED` | Added `CANCELLED` |
| `EquipmentCategory` | Display names (`'Tractor'`, `'Seed Drill'`) | `TRACTOR`, `HARVESTER`, `ROTAVATOR`, `SEED_DRILL`, `SPRAYER`, `PLOUGH`, `THRESHER`, `CULTIVATOR`, `OTHER` | Added `EquipmentCategoryCode` + display mapping in `types/api.ts` & `types/equipment.ts` |
| `PricingUnit` | Missing | `PER_HOUR`, `PER_ACRE`, `PER_DAY` | Added `PricingUnit` |
| `WaitlistStatus` | Missing | `WAITING`, `NOTIFIED`, `CONVERTED`, `CANCELLED`, `EXPIRED` | Added `WaitlistStatus` & `WaitlistResolutionAction` |
| `DisputeStatus` | Missing | `OPEN`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED` | Added `DisputeStatus` |
| `CreditStatus` | Missing | `OPEN`, `PARTIALLY_SETTLED`, `SETTLED`, `OVERDUE` | Added `CreditStatus` |
| `GroupMemberStatus` | Missing | `INVITED`, `CONFIRMED`, `DECLINED`, `REMOVED` | Added `GroupMemberStatus` |

---

## 3. Complete 98-Endpoint Integration Matrix

Status legend:
- `ENDPOINT_ALIGNED` — Path & method verified in `endpoints.ts`; service/UI wiring scheduled in Modules 2–8.
- `PENDING_SERVICE_WIRING` — Endpoint newly added to `endpoints.ts`; service method & UI integration pending in Modules 2–8.
- `UNSUPPORTED_BY_DESIGN` — Backend intentionally returns `501` or excludes feature; UI shows honest unavailable state.

### 3.1 Authentication (`AuthController` — 7 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `POST` | `/api/auth/register` | `AUTH.REGISTER` | `authService.register` | `BackendRegisterRequest` | `BackendUserResponse` (`201`) | Public (`ADMIN` → `403`) | `ENDPOINT_ALIGNED` (Module 3) |
| `POST` | `/api/auth/login` | `AUTH.LOGIN` | `authService.login` | `LoginCredentials` | `BackendAuthResponse` | Public (rate-limited) | `ENDPOINT_ALIGNED` (Module 3) |
| `POST` | `/api/auth/refresh` | `AUTH.REFRESH` | `apiClient` / `authService.refresh` | `RefreshTokenRequest` | `BackendAuthResponse` | Public (refresh token) | `PENDING_SERVICE_WIRING` (Module 2/3) |
| `POST` | `/api/auth/logout` | `AUTH.LOGOUT` | `authService.logout` | `LogoutRequest?` | `null` | Authenticated | `ENDPOINT_ALIGNED` (Module 3) |
| `GET` | `/api/auth/me` | `AUTH.ME` | `authService.getCurrentUser` | — | `BackendUserResponse` | Authenticated | `ENDPOINT_ALIGNED` (Module 3) |
| `POST` | `/api/auth/forgot-password` | `AUTH.FORGOT_PASSWORD` | `authService.requestPasswordReset` | `ForgotPasswordRequest` | `ApiError (501)` | Public | `UNSUPPORTED_BY_DESIGN` |
| `POST` | `/api/auth/reset-password` | `AUTH.RESET_PASSWORD` | — | `ResetPasswordRequest` | `ApiError (501)` | Public | `UNSUPPORTED_BY_DESIGN` |

### 3.2 Farmer (`FarmerController` — 10 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/farmers/me` | `FARMER.PROFILE` | `farmerService.getProfile` | — | `FarmerProfileResponse` | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `PUT` | `/api/farmers/me` | `FARMER.PROFILE` | `farmerService.updateProfile` | `UpdateFarmerProfileRequest` | `FarmerProfileResponse` | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/farmers/me/fields` | `FARMER.FIELDS` | `farmerService.getFields` | — | `FarmerFieldResponse[]` | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `POST` | `/api/farmers/me/fields` | `FARMER.FIELDS` | `farmerService.addField` | `FarmerFieldRequest` | `FarmerFieldResponse` (`201`) | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/farmers/me/fields/{fieldId}` | `FARMER.FIELD_BY_ID` | `farmerService.getFieldById` | — | `FarmerFieldResponse` | `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `PUT` | `/api/farmers/me/fields/{fieldId}` | `FARMER.FIELD_BY_ID` | `farmerService.updateField` | `FarmerFieldRequest` | `FarmerFieldResponse` | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `DELETE` | `/api/farmers/me/fields/{fieldId}` | `FARMER.FIELD_BY_ID` | `farmerService.deleteField` | — | `null` | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/farmers/me/bookings` | `FARMER.BOOKINGS` | `farmerService.getBookings` | `?page&size` | `PaginatedResponse<FarmerBookingSummaryResponse>` | `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `GET` | `/api/farmers/me/invoices` | `FARMER.INVOICES` | `farmerService.getInvoices` | `?page&size` | `PaginatedResponse<FarmerInvoiceSummaryResponse>` | `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `GET` | `/api/farmers/me/payments` | `FARMER.PAYMENTS` | `farmerService.getPayments` | `?page&size` | `PaginatedResponse<FarmerPaymentSummaryResponse>` | `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |

### 3.3 Public Equipment Marketplace (`EquipmentController` — 4 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request / Params | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/equipment` | `EQUIPMENT.BASE` | `equipmentService.getEquipment` | `search, category, location, minPrice, maxPrice, availability, sortBy, page, size` | `PaginatedResponse<BackendEquipmentResponse>` | Public | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/equipment/categories` | `EQUIPMENT.CATEGORIES` | `equipmentService.getCategories` | — | `EquipmentCategoryResponse[]` | Public | `PENDING_SERVICE_WIRING` (Module 4) |
| `GET` | `/api/equipment/{id}` | `EQUIPMENT.BY_ID` | `equipmentService.getEquipmentById` | — | `BackendEquipmentResponse` | Public | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/equipment/{id}/availability` | `EQUIPMENT.AVAILABILITY` | `equipmentService.checkAvailability` | `?startDateTime&endDateTime` | `EquipmentAvailabilityResponse` | Public | `PENDING_SERVICE_WIRING` (Module 4) |

### 3.4 Owner Equipment (`OwnerEquipmentController` — 6 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/owner/equipment` | `OWNER.EQUIPMENT` | `ownerService.getEquipment` | — | `BackendEquipmentResponse[]` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `POST` | `/api/owner/equipment` | `OWNER.EQUIPMENT` | `ownerService.createEquipment` | `EquipmentRequest` | `BackendEquipmentResponse` (`201`) | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `GET` | `/api/owner/equipment/{id}` | `OWNER.EQUIPMENT_BY_ID` | `ownerService.getEquipmentById` | — | `BackendEquipmentResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `PUT` | `/api/owner/equipment/{id}` | `OWNER.EQUIPMENT_BY_ID` | `ownerService.updateEquipment` | `EquipmentRequest` | `BackendEquipmentResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `PATCH` | `/api/owner/equipment/{id}/availability` | `OWNER.EQUIPMENT_AVAILABILITY` | `ownerService.updateEquipmentAvailability` | `UpdateEquipmentAvailabilityRequest` | `BackendEquipmentResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `DELETE` | `/api/owner/equipment/{id}` | `OWNER.EQUIPMENT_BY_ID` | `ownerService.deleteEquipment` | — | `null` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |

### 3.5 Bookings & Owner Booking Actions (`BookingController` 4 + `OwnerBookingController` 4 = 8 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request / Params | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `POST` | `/api/bookings` | `BOOKINGS.BASE` | `bookingService.createBooking` | `CreateBookingRequest` | `BackendBookingResponse` (`201`) | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/bookings` | `BOOKINGS.BASE` | `bookingService.getBookings` | `?status&page&size` | `PaginatedResponse<BackendBookingResponse>` | `FARMER \| OWNER` | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/bookings/{id}` | `BOOKINGS.BY_ID` | `bookingService.getBookingById` | — | `BackendBookingResponse` | `FARMER \| OWNER` | `ENDPOINT_ALIGNED` (Module 4) |
| `PATCH` | `/api/bookings/{id}/cancel` | `BOOKINGS.CANCEL` | `bookingService.cancelBooking` | — | `BackendBookingResponse` | `FARMER \| OWNER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `GET` | `/api/owner/bookings` | `OWNER.BOOKINGS` | `ownerService.getBookings` | `?status&page&size` | `PaginatedResponse<BackendBookingResponse>` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `PATCH` | `/api/owner/bookings/{id}/approve` | `OWNER.BOOKING_APPROVE` | `ownerService.approveBooking` | — | `BackendBookingResponse` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `PATCH` | `/api/owner/bookings/{id}/reject` | `OWNER.BOOKING_REJECT` | `ownerService.rejectBooking` | `RejectBookingRequest` | `BackendBookingResponse` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `PATCH` | `/api/owner/bookings/{id}/schedule` | `OWNER.BOOKING_SCHEDULE` | `ownerService.scheduleBooking` | `ScheduleBookingRequest?` | `BackendBookingResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |

### 3.6 Group Bookings (`GroupBookingController` — 5 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `POST` | `/api/group-bookings` | `GROUP_BOOKINGS.BASE` | `bookingService.createGroupBooking` | `CreateGroupBookingRequest` | `BackendGroupBookingResponse` (`201`) | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `GET` | `/api/group-bookings` | `GROUP_BOOKINGS.BASE` | `bookingService.getGroupBookings` | — | `BackendGroupBookingResponse[]` | `FARMER \| OWNER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `GET` | `/api/group-bookings/{id}` | `GROUP_BOOKINGS.BY_ID` | `bookingService.getGroupBookingById` | — | `BackendGroupBookingResponse` | `FARMER \| OWNER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `POST` | `/api/group-bookings/{id}/members` | `GROUP_BOOKINGS.MEMBERS` | `bookingService.addGroupMember` | `AddGroupMemberRequest` | `BackendGroupBookingResponse` (`201`) | Leader `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `DELETE` | `/api/group-bookings/{id}/members/{memberId}` | `GROUP_BOOKINGS.MEMBER_BY_ID` | `bookingService.removeGroupMember` | — | `BackendGroupBookingResponse` | Leader `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |

### 3.7 Work Verification & Disputes (`WorkVerificationController` — 4 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/bookings/{id}/verification` | `BOOKINGS.VERIFICATION` | `farmerService.getWorkVerification` | — | `WorkVerificationResponse` | `FARMER \| OWNER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `POST` | `/api/bookings/{id}/verify` | `BOOKINGS.VERIFY` | `farmerService.verifyWork` | `VerifyWorkRequest?` | `WorkVerificationResponse` | `FARMER` | `ENDPOINT_ALIGNED` (Module 4) |
| `POST` | `/api/bookings/{id}/disputes` | `BOOKINGS.DISPUTES` | `farmerService.raiseDispute` | `RaiseDisputeRequest` | `WorkDisputeResponse` (`201`) | `FARMER` | `PENDING_SERVICE_WIRING` (Module 4) |
| `GET` | `/api/bookings/{id}/disputes` | `BOOKINGS.DISPUTES` | `farmerService.listDisputes` | — | `WorkDisputeResponse[]` | `FARMER \| OWNER` | `PENDING_SERVICE_WIRING` (Module 4) |

### 3.8 Operator Jobs, Breakdowns & Maintenance (`OperatorController` 8 + `OperatorMaintenanceController` 2 = 10 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/operator/me` | `OPERATOR.ME` | `operatorService.getProfile` | — | `OperatorProfileResponse` | `OPERATOR` | `PENDING_SERVICE_WIRING` (Module 5) |
| `GET` | `/api/operator/jobs` | `OPERATOR.JOBS` | `operatorService.getAssignedJobs` | — | `BackendJobResponse[]` | `OPERATOR` | `ENDPOINT_ALIGNED` (Module 5) |
| `GET` | `/api/operator/jobs/{id}` | `OPERATOR.JOB_BY_ID` | `operatorService.getAssignedJob` | — | `BackendJobResponse` | `OPERATOR` | `PENDING_SERVICE_WIRING` (Module 5) |
| `PATCH` | `/api/operator/jobs/{id}/start` | `OPERATOR.START_JOB` | `operatorService.startJob` | — | `BackendJobResponse` | `OPERATOR` | `ENDPOINT_ALIGNED` (Module 5) |
| `PATCH` | `/api/operator/jobs/{id}/progress` | `OPERATOR.JOB_PROGRESS` | `operatorService.updateJobProgress` | `UpdateJobProgressRequest` | `BackendJobResponse` | `OPERATOR` | `PENDING_SERVICE_WIRING` (Module 5) |
| `POST` | `/api/operator/jobs/{id}/complete` | `OPERATOR.COMPLETE_JOB` | `operatorService.completeJob` | `CompleteJobRequest` | `BackendJobResponse` | `OPERATOR` | `ENDPOINT_ALIGNED` (Module 5) |
| `POST` | `/api/operator/breakdowns` | `OPERATOR.BREAKDOWNS` | `operatorService.submitBreakdownReport` | `CreateBreakdownReportRequest` | `BackendBreakdownReportResponse` (`201`) | `OPERATOR` | `ENDPOINT_ALIGNED` (Module 5) |
| `GET` | `/api/operator/breakdowns` | `OPERATOR.BREAKDOWNS` | `operatorService.getBreakdownReports` | — | `BackendBreakdownReportResponse[]` | `OPERATOR` | `PENDING_SERVICE_WIRING` (Module 5) |
| `GET` | `/api/operator/maintenance-tasks` | `OPERATOR.MAINTENANCE` | `operatorService.getMaintenanceTasks` | — | `BackendMaintenanceTaskResponse[]` | `OPERATOR` | `ENDPOINT_ALIGNED` (Module 5) |
| `PATCH` | `/api/operator/maintenance-tasks/{id}` | `OPERATOR.MAINTENANCE_BY_ID` | `operatorService.updateMaintenanceTask` | `UpdateMaintenanceTaskRequest` | `BackendMaintenanceTaskResponse` | `OPERATOR` | `ENDPOINT_ALIGNED` (Module 5) |

### 3.9 Owner Operators, Business, Scheduling, Maintenance & Analytics (25 endpoints)

| Controller | Method | Backend Path | `API_ENDPOINTS` Key | Request / Params | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `OwnerOperatorController` | `GET` | `/api/owner/operators` | `OWNER.OPERATORS` | — | `OperatorProfileResponse[]` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerOperatorController` | `POST` | `/api/owner/operators` | `OWNER.OPERATORS` | `CreateOperatorRequest` | `OperatorProfileResponse` (`201`) | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerOperatorController` | `GET` | `/api/owner/operators/{id}` | `OWNER.OPERATOR_BY_ID` | — | `OperatorProfileResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerOperatorController` | `PUT` | `/api/owner/operators/{id}` | `OWNER.OPERATOR_BY_ID` | `UpdateOperatorRequest` | `OperatorProfileResponse` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerOperatorController` | `DELETE` | `/api/owner/operators/{id}` | `OWNER.OPERATOR_BY_ID` | — | `null` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerOperatorController` | `POST` | `/api/owner/jobs/{jobId}/assign-operator` | `OWNER.ASSIGN_OPERATOR_TO_JOB` | `AssignOperatorRequest` | `BackendJobResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerOperatorController` | `POST` | `/api/owner/bookings/{bookingId}/assign-operator` | `OWNER.ASSIGN_OPERATOR_TO_BOOKING` | `AssignOperatorRequest` | `BackendJobResponse` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerBusinessController` | `GET` | `/api/owner/business` | `OWNER.BUSINESS` | — | `OwnerBusinessResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerBusinessController` | `PUT` | `/api/owner/business` | `OWNER.BUSINESS` | `UpdateBusinessRequest` | `OwnerBusinessResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerBusinessController` | `GET` | `/api/owner/locations` | `OWNER.LOCATIONS` | — | `BusinessLocationResponse[]` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerBusinessController` | `POST` | `/api/owner/locations` | `OWNER.LOCATIONS` | `BusinessLocationRequest` | `BusinessLocationResponse` (`201`) | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerBusinessController` | `DELETE` | `/api/owner/locations/{locationId}` | `OWNER.LOCATION_BY_ID` | — | `null` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerBusinessController` | `GET` | `/api/owner/analytics` | `OWNER.ANALYTICS` | `?fromDate&toDate` | `BackendOwnerAnalyticsResponse` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerSchedulingController` | `GET` | `/api/owner/shortages` | `OWNER.SHORTAGES` | `?status` | `BackendShortageAlertResponse[]` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerSchedulingController` | `GET` | `/api/owner/waitlist` | `OWNER.WAITLIST` | `?status` | `WaitlistEntryResponse[]` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerSchedulingController` | `POST` | `/api/owner/waitlist/{id}/resolve` | `OWNER.WAITLIST_RESOLVE` | `ResolveWaitlistRequest` | `WaitlistEntryResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerSchedulingController` | `GET` | `/api/owner/booking-conflicts` | `OWNER.CONFLICTS` | `?status` | `BackendBookingConflictResponse[]` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerSchedulingController` | `GET` | `/api/owner/booking-conflicts/{id}/alternatives` | `OWNER.CONFLICT_ALTERNATIVES` | — | `ConflictAlternativesResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerSchedulingController` | `POST` | `/api/owner/booking-conflicts/{id}/resolve` | `OWNER.CONFLICT_RESOLVE` | `ResolveConflictRequest` | `BackendBookingConflictResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerMaintenanceController` | `GET` | `/api/owner/breakdowns` | `OWNER.BREAKDOWNS` | `?status` | `BreakdownDetailResponse[]` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerMaintenanceController` | `GET` | `/api/owner/breakdowns/{id}` | `OWNER.BREAKDOWN_BY_ID` | — | `BreakdownDetailResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerMaintenanceController` | `PATCH` | `/api/owner/breakdowns/{id}/review` | `OWNER.BREAKDOWN_REVIEW` | `ReviewBreakdownRequest` | `BreakdownDetailResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerMaintenanceController` | `POST` | `/api/owner/maintenance-tasks` | `OWNER.MAINTENANCE` | `CreateMaintenanceTaskRequest` | `BackendMaintenanceTaskResponse` (`201`) | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `OwnerMaintenanceController` | `GET` | `/api/owner/maintenance-tasks` | `OWNER.MAINTENANCE` | — | `BackendMaintenanceTaskResponse[]` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `OwnerMaintenanceController` | `PATCH` | `/api/owner/maintenance-tasks/{id}` | `OWNER.MAINTENANCE_BY_ID` | `UpdateMaintenanceTaskRequest` | `BackendMaintenanceTaskResponse` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |

### 3.10 Billing, Invoices & Payments (`BillingController` — 7 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request DTO | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/owner/invoices` | `OWNER.INVOICES` | `paymentService.getOwnerInvoices` | — | `BackendInvoiceResponse[]` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `GET` | `/api/owner/payments` | `OWNER.PAYMENTS` | `paymentService.getOwnerPayments` | — | `BackendPaymentResponse[]` | `OWNER` (approved) | `ENDPOINT_ALIGNED` (Module 6) |
| `GET` | `/api/owner/credit-records` | `OWNER.CREDIT_RECORDS` | `paymentService.getOwnerCreditRecords` | — | `CreditRecordResponse[]` | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `POST` | `/api/invoices` | `PAYMENTS.INVOICES` | `paymentService.createInvoice` | `CreateInvoiceRequest` | `BackendInvoiceResponse` (`201`) | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `GET` | `/api/invoices/{id}` | `PAYMENTS.INVOICE_BY_ID` | `paymentService.getInvoiceById` | — | `BackendInvoiceResponse` | `OWNER \| FARMER` (`ADMIN`/`OPERATOR` → `403`) | `ENDPOINT_ALIGNED` (Module 4/6) |
| `POST` | `/api/payments/record` | `PAYMENTS.RECORD` | `paymentService.recordPayment` | `RecordPaymentRequest` | `BackendPaymentResponse` (`201`) | `OWNER` (approved) | `PENDING_SERVICE_WIRING` (Module 6) |
| `GET` | `/api/payments/{id}` | `PAYMENTS.BY_ID` | `paymentService.getPaymentById` | — | `BackendPaymentResponse` | `OWNER \| FARMER` (`ADMIN`/`OPERATOR` → `403`) | `PENDING_SERVICE_WIRING` (Module 4/6) |

### 3.11 Admin & Audit (`AdminController` — 12 endpoints)

| Method | Backend Path | `API_ENDPOINTS` Key | Frontend Service Function | Request / Params | Response DTO (`data`) | Required Role / Auth | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/api/admin/dashboard` | `ADMIN.DASHBOARD` | `adminService.getDashboard` | — | `AdminDashboardResponse` | `ADMIN` | `PENDING_SERVICE_WIRING` (Module 7) |
| `GET` | `/api/admin/users` | `ADMIN.USERS` | `adminService.getUsers` | `?role&status&page&size` | `PaginatedResponse<BackendUserResponse>` | `ADMIN` | `ENDPOINT_ALIGNED` (Module 7) |
| `GET` | `/api/admin/users/{id}` | `ADMIN.USER_BY_ID` | `adminService.getUserById` | — | `BackendUserResponse` | `ADMIN` | `PENDING_SERVICE_WIRING` (Module 7) |
| `PATCH` | `/api/admin/users/{id}/status` | `ADMIN.USER_STATUS` | `adminService.updateUserStatus` | `UpdateUserStatusRequest` | `BackendUserResponse` | `ADMIN` | `PENDING_SERVICE_WIRING` (Module 7) |
| `PATCH` | `/api/admin/users/{id}/role` | `ADMIN.USER_ROLE` | `adminService.updateUserRole` | `UpdateUserRoleRequest` | `BackendUserResponse` | `ADMIN` | `PENDING_SERVICE_WIRING` (Module 7) |
| `GET` | `/api/admin/owner-approvals` | `ADMIN.OWNER_APPROVALS` | `adminService.getOwnerApprovals` | `?status` | `OwnerApprovalResponse[]` | `ADMIN` | `ENDPOINT_ALIGNED` (Module 7) |
| `PATCH` | `/api/admin/owner-approvals/{ownerId}/approve` | `ADMIN.OWNER_APPROVE` | `adminService.approveOwner` | `ReviewOwnerApprovalRequest?` | `OwnerApprovalResponse` | `ADMIN` | `PENDING_SERVICE_WIRING` (Module 7) |
| `PATCH` | `/api/admin/owner-approvals/{ownerId}/reject` | `ADMIN.OWNER_REJECT` | `adminService.rejectOwner` | `ReviewOwnerApprovalRequest?` | `OwnerApprovalResponse` | `ADMIN` | `PENDING_SERVICE_WIRING` (Module 7) |
| `GET` | `/api/admin/platform-monitoring` | `ADMIN.MONITORING` | `adminService.getPlatformMonitoring` | — | `PlatformMonitoringResponse` | `ADMIN` | `ENDPOINT_ALIGNED` (Module 7) |
| `GET` | `/api/admin/audit-logs` | `ADMIN.AUDIT_LOGS` | `adminService.getAuditLogs` | `?page&size` | `PaginatedResponse<BackendAuditLogResponse>` | `ADMIN` | `ENDPOINT_ALIGNED` (Module 7) |
| `GET` | `/api/admin/settings` | `ADMIN.SETTINGS` | `adminService.getSettings` | — | `BackendPlatformSettingsResponse` | `ADMIN` | `ENDPOINT_ALIGNED` (Module 7) |
| `PUT` | `/api/admin/settings` | `ADMIN.SETTINGS` | `adminService.updateSettings` | `UpdatePlatformSettingsRequest` | `BackendPlatformSettingsResponse` | `ADMIN` | `ENDPOINT_ALIGNED` (Module 7) |

**Total:** 7 + 10 + 4 + 6 + 8 + 5 + 4 + 10 + 25 + 7 + 12 = **98 endpoints**.
