# AgriRent Database Schema Design

**Module:** 2 — Database Design & Entity Relationships  
**Database:** PostgreSQL 15+  
**Migration Mechanism:** Flyway (single source of truth; Hibernate `ddl-auto: validate`)  
**Naming Convention:** `snake_case` tables & columns, plural table names  
**Primary Keys:** `UUID` (generated in application/JPA or PostgreSQL; singleton `platform_settings` uses `SMALLINT` constrained to `id = 1`)  
**Monetary Values:** `NUMERIC(14, 2)` exclusively (Java `BigDecimal`, scale `2`, `HALF_UP`)  
**Measurements (area, hours, meters, fuel):** `NUMERIC(12, 2)`  
**Controlled Enumerations:** `VARCHAR(40)` with explicit `CHECK` constraints (safer for additive Flyway migrations than native PostgreSQL `ENUM` types)  
**Timestamps:** `TIMESTAMP WITH TIME ZONE` (`TIMESTAMPTZ`) stored in UTC (Java `Instant`, serialized as ISO-8601 UTC strings; pure calendar dates use `DATE` / `LocalDate`)

> **Important design rule:** No GPS latitude/longitude columns exist anywhere in this schema. All locations are strictly user-provided descriptive fields (village, district, state, landmark, service zone, address).

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o| farmer_profiles : "has"
    users ||--o| owner_profiles : "has"
    users ||--o| operator_profiles : "has"
    users ||--o{ revoked_tokens : "revokes"
    users ||--o{ refresh_tokens : "issues"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"

    farmer_profiles ||--o{ farmer_fields : "owns"
    owner_profiles ||--o| rental_businesses : "operates"
    rental_businesses ||--o{ business_locations : "serves"
    rental_businesses ||--o{ equipment : "owns"
    rental_businesses ||--o{ operator_profiles : "employs"

    equipment ||--o{ bookings : "reserved_in"
    farmer_profiles ||--o{ bookings : "requests"
    farmer_fields ||--o{ bookings : "performed_on"
    rental_businesses ||--o{ bookings : "fulfills"
    bookings ||--o{ booking_status_history : "logs"

    group_bookings ||--o{ group_booking_members : "contains"
    group_bookings ||--o| bookings : "primary_booking"
    equipment ||--o{ group_bookings : "targets"
    farmer_profiles ||--o{ group_bookings : "leads"

    bookings ||--o| jobs : "spawns"
    operator_profiles ||--o{ jobs : "assigned"
    jobs ||--o| job_execution_records : "records"
    job_execution_records ||--o{ job_evidence : "attaches"
    bookings ||--o{ work_disputes : "disputed_by"

    equipment ||--o{ shortage_alerts : "short_for"
    shortage_alerts ||--o{ waitlist_entries : "queues"
    bookings ||--o{ booking_conflicts : "involved_in"

    equipment ||--o{ breakdown_reports : "suffers"
    jobs ||--o{ breakdown_reports : "during"
    breakdown_reports ||--o{ maintenance_tasks : "triggers"
    equipment ||--o{ maintenance_tasks : "serviced_by"
    operator_profiles ||--o{ maintenance_tasks : "assigned_to"
    maintenance_tasks ||--o{ maintenance_records : "logs"

    bookings ||--o| invoices : "billed_by"
    invoices ||--o{ invoice_items : "details"
    invoices ||--o{ payments : "settled_by"
    invoices ||--o| credit_records : "tracked_in"
    farmer_profiles ||--o{ credit_records : "owes"
    rental_businesses ||--o{ credit_records : "receives"
```

---

## 2. Core Relationship Explanations

### 2.1 Bookings & Overlapping Booking Prevention (DB + Transaction Safety)
- Each row in `bookings` represents a reservation for one **physical unit** (`assigned_unit_number`, default `1`, constrained to `>= 1`) of an `equipment` listing over `[start_date_time, end_date_time)`.
- **Active blocking statuses:** `APPROVED`, `SCHEDULED`, `ASSIGNED`, `IN_PROGRESS`. (`PENDING`, `REJECTED`, `CANCELLED`, `COMPLETED`, `VERIFIED`, `DISPUTED` do not block future reservations.)
- **Database-level protection (PostgreSQL):**
  - `CHECK (end_date_time > start_date_time)` prevents inverted time windows.
  - `CHECK (assigned_unit_number >= 1)` guarantees a valid unit slot.
  - **PostgreSQL `EXCLUDE USING gist` constraint** (requires `btree_gist` extension):
    ```sql
    CREATE EXTENSION IF NOT EXISTS btree_gist;

    ALTER TABLE bookings
      ADD CONSTRAINT excl_bookings_no_overlap
      EXCLUDE USING gist (
        equipment_id WITH =,
        assigned_unit_number WITH =,
        tstzrange(start_date_time, end_date_time, '[)') WITH &&
      )
      WHERE (booking_status IN ('APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS'));
    ```
  - This guarantees PostgreSQL rejects any concurrent overlapping reservation of the same physical unit even across multiple application instances.
  - **Multi-unit fleet support & unit-quantity enforcement:** When an owner lists `quantity_total = 3`, bookings can occupy unit slots `1`, `2`, and `3` concurrently, while still preventing double-booking of the same unit. A PostgreSQL trigger in `V2__booking_overlap_exclusion.sql` (`trg_bookings_check_unit_quantity` + `trg_equipment_check_quantity_reduction`) enforces `assigned_unit_number <= equipment.quantity_total` on every booking insert/update and prevents reducing `equipment.quantity_total` below any active booking's `assigned_unit_number`.
- **Transaction-safe business logic (Service layer):**
  - Booking approval/scheduling acquires a `PESSIMISTIC_WRITE` row lock on the `equipment` record inside `@Transactional`, picks the first free `assigned_unit_number` in `1..quantity_total`, and checks active overlapping bookings before inserting/updating.
  - The database exclusion constraint and unit-quantity trigger act as the final atomic backstop.
- **Note on H2 vs PostgreSQL migrations:** `btree_gist`, `EXCLUDE USING gist`, `tstzrange`, partial unique indexes (`WHERE ...`), and PL/pgSQL triggers are PostgreSQL-specific syntax.
  - `V1__initial_schema.sql` holds portable PostgreSQL DDL (tables, FKs, uniques, `CHECK` constraints, B-tree indexes, `TIMESTAMPTZ`, `NUMERIC`).
  - `V2__booking_overlap_exclusion.sql` holds PostgreSQL-only enforcement: `btree_gist`, `EXCLUDE USING gist` on `tstzrange`, partial unique index on `group_booking_members(group_booking_id, farmer_id)`, and the unit-quantity enforcement triggers.

### 2.2 Group Booking Relationship
- **Design choice:** A `group_bookings` record represents a coordinated request led by one farmer (`leader_farmer_id`) sharing **one primary equipment booking** (`primary_booking_id`, nullable while `FORMING`/`REQUESTED`, unique once linked when `CONFIRMED`).
- Individual participating farmers, their field references (or descriptive location if invited before registering), land areas, confirmation status, and proportional `allocated_cost_share` are tracked in `group_booking_members`.
- **Integrity rules:**
  - Partial unique index prevents the same registered farmer from joining the same group twice: `(group_booking_id, farmer_id) WHERE farmer_id IS NOT NULL`.
  - Unique constraint prevents duplicate participant phone numbers in the same group: `(group_booking_id, phone)`.
  - Zero duplicate bookings are created per member.

### 2.3 Equipment Availability, Shortage Alerts & Waitlist
- `equipment` tracks fleet capacity (`quantity_total`, `quantity_available`), operational status (`availability_status`), and physical condition (`maintenance_status`).
- When a booking cannot be fulfilled because no unit is free in the requested time window (or equipment is in `MAINTENANCE`/`UNAVAILABLE`):
  - A `shortage_alerts` record is created referencing the `equipment`, `owner_business`, and optional originating `booking`. It tracks requested vs available quantity and resolution status (`OPEN`, `WAITLISTED`, `ALTERNATIVE_SUGGESTED`, `RESOLVED`).
  - Farmers requesting notification/re-scheduling are queued in `waitlist_entries`, linked to the `shortage_alert` (optional) and target `equipment` + desired window. When resolved into an actual booking, `resolved_booking_id` links directly to the created booking.
  - **No automatic confirmation:** Waitlisted requests never auto-convert into `APPROVED` bookings without availability verification and owner action.

### 2.4 Breakdown & Maintenance Relationships
- Operators report equipment failures via `breakdown_reports` linked to `equipment`, `owner_business`, reporting `operator`, optional `related_job`, and optional `affected_booking`.
- Critical/high breakdowns allow the owner to mark equipment `MAINTENANCE`/`UNAVAILABLE` and record a `replacement_equipment_id` (self-referencing another unit in the owner's business) and `expected_availability_date`.
- `maintenance_tasks` represent scheduled/assigned repair work (optionally triggered by a `breakdown_report_id`) assigned to an operator/technician within the same `owner_business`.
- `maintenance_records` provide an append-only history of repairs performed, parts replaced, actual cost (`NUMERIC(14,2)`), downtime hours, and post-repair condition. When all blocking tasks complete, service logic restores `equipment.availability_status`.

### 2.5 Work Execution & Billing Flow
- Approved/scheduled bookings spawn **at most one** `jobs` row (`booking_id UNIQUE`).
- Only the assigned operator writes to `job_execution_records` (1:1 with `jobs`) and uploads `job_evidence` references.
- Farmers verify completion directly on the job/booking (`verification_status`) or open rows in `work_disputes`.
- Completed bookings generate **at most one** `invoices` row (`booking_id UNIQUE`) composed of `invoice_items`.
- `payments` record partial or full offline/tracked settlements against an invoice (**no fake gateway claims**).
- `credit_records` (1:1 optional with an invoice when deferred/partial balance exists) track outstanding farmer credit per owner business.

---

## 3. Normalization Decisions

1. **No duplicated user identity columns on role profiles:** `full_name`, `email`, `phone`, `password_hash`, `role`, `account_status`, and base location live solely in `users`. Role-specific tables (`farmer_profiles`, `owner_profiles`, `operator_profiles`) hold only role-specific attributes.
2. **Strict multi-tenant ownership anchor (`owner_business_id`):** Equipment, operators, bookings, jobs, breakdowns, maintenance tasks, invoices, payments, and credit records all carry `owner_business_id` FK so ownership checks are indexed and unambiguous without deep multi-table joins.
3. **Computed credit exposure instead of mutable `pending_credit` column on `farmer_profiles`:** `farmer_profiles` stores `credit_limit` only; outstanding credit is derived from `credit_records` (or `invoices.outstanding_balance`) inside transactions to eliminate drift.
4. **Snapshots only where legally/historically required:** `bookings.field_location_snapshot` preserves the field address at booking time in case the farmer later edits or deletes the field description. `audit_logs.actor_name` and `actor_role` preserve historical audit attribution even if a user record changes.
5. **Single table for platform configuration:** `platform_settings` is enforced as a singleton row (`id = 1 CHECK (id = 1)`).
6. **Zero raw token/password storage:** `users.password_hash` stores BCrypt hashes only; `refresh_tokens.token_hash` stores SHA-256 hashes only; `revoked_tokens` stores JWT `jti` + expiry for cleanup.
7. **31 focused tables total** — no speculative or unused tables (`owner_approval_reviews` merged directly into `owner_profiles`).

---

## 4. Table Inventory (31 Tables)

### A. Identity, Auth & System (6 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `users` | `id (UUID PK)`, `full_name`, `email`, `phone`, `password_hash`, `role`, `account_status`, `village`, `district`, `state`, `avatar_url`, `created_at`, `updated_at` | `UNIQUE(email)`, `UNIQUE(phone)`, `CHECK role IN (...)`, `CHECK account_status IN (...)`, idx `(role, account_status)` |
| `revoked_tokens` | `id (UUID PK)`, `jti`, `user_id (FK users)`, `token_type`, `expires_at`, `revoked_at` | `UNIQUE(jti)`, idx `(expires_at)`, idx `(user_id)` |
| `refresh_tokens` | `id (UUID PK)`, `token_hash`, `user_id (FK users)`, `expires_at`, `revoked`, `revoked_at`, `created_at` | `UNIQUE(token_hash)`, idx `(user_id, revoked)`, idx `(expires_at)` |
| `notifications` | `id (UUID PK)`, `recipient_id (FK users)`, `recipient_role`, `type`, `title`, `message`, `link_to`, `is_read`, `read_at`, `created_at` | `CHECK type IN (...)`, idx `(recipient_id, is_read, created_at DESC)` |
| `audit_logs` | `id (UUID PK)`, `actor_id (FK users, nullable)`, `actor_name`, `actor_role`, `action`, `target_entity`, `target_id`, `details`, `status`, `created_at` | `CHECK status IN ('SUCCESS','WARNING','FAILED')`, idx `(created_at DESC)`, idx `(target_entity, target_id)`, idx `(actor_id)` |
| `platform_settings` | `id (SMALLINT PK=1)`, `platform_name`, `support_email`, `support_phone`, `default_currency`, `require_owner_approval`, `allow_group_bookings`, `enable_conflict_warnings`, `maintenance_mode`, `max_booking_duration_hours`, `updated_by_user_id (FK users)`, `updated_at` | `CHECK (id = 1)`, `CHECK (max_booking_duration_hours > 0)` |

*Note: Owner approval review metadata (`approval_status`, `review_notes`, `reviewed_by_user_id`, `reviewed_at`, `approved_at`) is stored directly on `owner_profiles` to avoid a redundant table.*

### B. Farmer, Owner & Operator Profiles (6 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `farmer_profiles` | `id (UUID PK)`, `user_id (FK users)`, `credit_limit NUMERIC(14,2)`, `created_at`, `updated_at` | `UNIQUE(user_id)`, `CHECK (credit_limit >= 0)` |
| `farmer_fields` | `id (UUID PK)`, `farmer_id (FK farmer_profiles)`, `field_name`, `village`, `district`, `state`, `land_area NUMERIC(12,2)`, `area_unit`, `soil_type`, `crop_type`, `location_description`, `landmark`, `notes`, `active`, `created_at`, `updated_at` | `CHECK (land_area > 0)`, idx `(farmer_id, active)` |
| `owner_profiles` | `id (UUID PK)`, `user_id (FK users)`, `approval_status`, `review_notes`, `reviewed_by_user_id (FK users)`, `reviewed_at`, `approved_at`, `fleet_size_estimate`, `created_at`, `updated_at` | `UNIQUE(user_id)`, `CHECK approval_status IN (...)`, `CHECK (fleet_size_estimate >= 0)`, idx `(approval_status)` |
| `rental_businesses` | `id (UUID PK)`, `owner_profile_id (FK owner_profiles)`, `business_name`, `business_address`, `gst_or_reg_number`, `service_area`, `active`, `created_at`, `updated_at` | `UNIQUE(owner_profile_id)`, `UNIQUE(gst_or_reg_number)` (nullable), idx `(active)` |
| `business_locations` | `id (UUID PK)`, `owner_business_id (FK rental_businesses)`, `location_name`, `village`, `district`, `state`, `address_description`, `is_primary`, `active`, `created_at`, `updated_at` | idx `(owner_business_id, active)` (text-only; zero GPS) |
| `operator_profiles` | `id (UUID PK)`, `user_id (FK users)`, `owner_business_id (FK rental_businesses)`, `license_number`, `experience_years`, `skills`, `availability_status`, `active`, `created_at`, `updated_at` | `UNIQUE(user_id)`, `UNIQUE(license_number)`, `CHECK (experience_years >= 0)`, idx `(owner_business_id, availability_status)` |

### C. Equipment Marketplace (1 table)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `equipment` | `id (UUID PK)`, `owner_business_id (FK rental_businesses)`, `business_location_id (FK business_locations, nullable)`, `equipment_name`, `category`, `model`, `description`, `rental_price NUMERIC(14,2)`, `pricing_unit`, `rental_price_per_hour NUMERIC(14,2)`, `rental_price_per_acre NUMERIC(14,2)`, `location_description`, `quantity_total INT`, `quantity_available INT`, `availability_status`, `maintenance_status`, `image_url`, `horsepower`, `year_of_manufacture`, `fuel_type`, `active`, `created_at`, `updated_at` | `CHECK (rental_price >= 0)`, `CHECK (quantity_total >= 1)`, `CHECK (quantity_available >= 0 AND quantity_available <= quantity_total)`, `CHECK category IN (...)`, `CHECK pricing_unit IN (...)`, `CHECK availability_status IN (...)`, `CHECK maintenance_status IN (...)`, idx `(owner_business_id, active)`, idx `(category, availability_status, active)`, idx `(location_description)` |

### D. Bookings & Group Bookings (4 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `bookings` | `id (UUID PK)`, `booking_reference`, `booking_type`, `group_booking_id (FK, nullable)`, `farmer_id (FK farmer_profiles)`, `owner_business_id (FK rental_businesses)`, `equipment_id (FK equipment)`, `field_id (FK farmer_fields, nullable)`, `assigned_unit_number INT`, `field_location_snapshot`, `start_date_time`, `end_date_time`, `duration_hours NUMERIC(12,2)`, `land_area NUMERIC(12,2)`, `area_unit`, `estimated_cost NUMERIC(14,2)`, `final_cost NUMERIC(14,2)`, `booking_status`, `instructions`, `rejection_reason`, `created_at`, `updated_at` | `UNIQUE(booking_reference)`, `CHECK (end_date_time > start_date_time)`, `CHECK (assigned_unit_number >= 1)`, `CHECK (estimated_cost >= 0)`, `CHECK (final_cost IS NULL OR final_cost >= 0)`, `CHECK booking_status IN (...)`, idx `(equipment_id, booking_status, start_date_time, end_date_time)`, idx `(farmer_id, created_at DESC)`, idx `(owner_business_id, booking_status)`, PostgreSQL `EXCLUDE USING gist` in `V2` |
| `booking_status_history` | `id (UUID PK)`, `booking_id (FK bookings)`, `status`, `note`, `updated_by_user_id (FK users)`, `created_at` | `CHECK status IN (...)`, idx `(booking_id, created_at)` |
| `group_bookings` | `id (UUID PK)`, `group_reference`, `group_name`, `leader_farmer_id (FK farmer_profiles)`, `equipment_id (FK equipment)`, `owner_business_id (FK rental_businesses)`, `primary_booking_id (FK bookings, nullable)`, `scheduled_start_date_time`, `scheduled_end_date_time`, `total_land_area NUMERIC(12,2)`, `estimated_total_cost NUMERIC(14,2)`, `group_status`, `notes`, `created_at`, `updated_at` | `UNIQUE(group_reference)`, `UNIQUE(primary_booking_id)` (nullable), `CHECK (scheduled_end_date_time > scheduled_start_date_time)`, `CHECK (total_land_area >= 0)`, `CHECK (estimated_total_cost >= 0)`, idx `(leader_farmer_id)`, idx `(owner_business_id, group_status)` |
| `group_booking_members` | `id (UUID PK)`, `group_booking_id (FK group_bookings)`, `farmer_id (FK farmer_profiles, nullable)`, `field_id (FK farmer_fields, nullable)`, `member_name`, `phone`, `village`, `district`, `land_area NUMERIC(12,2)`, `allocated_cost_share NUMERIC(14,2)`, `participation_status`, `confirmed_at`, `created_at` | `UNIQUE(group_booking_id, phone)`, partial unique `(group_booking_id, farmer_id) WHERE farmer_id IS NOT NULL`, `CHECK (land_area > 0)`, `CHECK (allocated_cost_share >= 0)` |

*Note: Circular FK `bookings.group_booking_id -> group_bookings.id` and `group_bookings.primary_booking_id -> bookings.id` is added via `ALTER TABLE` after both tables exist.*

### E. Jobs, Execution & Verification (4 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `jobs` | `id (UUID PK)`, `booking_id (FK bookings)`, `owner_business_id (FK rental_businesses)`, `operator_id (FK operator_profiles, nullable)`, `equipment_id (FK equipment)`, `scheduled_start_date_time`, `scheduled_end_date_time`, `progress_percent INT`, `job_status`, `assigned_at`, `started_at`, `completed_at`, `verification_status`, `verification_notes`, `dispute_reason`, `verified_by_user_id (FK users)`, `verified_at`, `created_at`, `updated_at` | `UNIQUE(booking_id)`, `CHECK (progress_percent BETWEEN 0 AND 100)`, `CHECK job_status IN (...)`, `CHECK verification_status IN (...)`, idx `(operator_id, job_status)`, idx `(owner_business_id, job_status)` |
| `job_execution_records` | `id (UUID PK)`, `job_id (FK jobs)`, `start_time`, `completion_time`, `working_hours NUMERIC(12,2)`, `start_meter_reading NUMERIC(12,2)`, `end_meter_reading NUMERIC(12,2)`, `area_covered NUMERIC(12,2)`, `diesel_consumption_liters NUMERIC(12,2)`, `work_notes`, `submitted_at`, `updated_at` | `UNIQUE(job_id)`, `CHECK (end_meter_reading IS NULL OR start_meter_reading IS NULL OR end_meter_reading >= start_meter_reading)`, `CHECK (working_hours IS NULL OR working_hours >= 0)` |
| `job_evidence` | `id (UUID PK)`, `execution_record_id (FK job_execution_records)`, `file_name`, `reference_url`, `content_type`, `notes`, `uploaded_by_user_id (FK users)`, `uploaded_at` | idx `(execution_record_id)` |
| `work_disputes` | `id (UUID PK)`, `booking_id (FK bookings)`, `job_id (FK jobs)`, `raised_by_farmer_id (FK farmer_profiles)`, `reason`, `status`, `resolution_notes`, `resolved_by_user_id (FK users)`, `created_at`, `resolved_at` | `CHECK status IN ('OPEN','UNDER_REVIEW','RESOLVED','REJECTED')`, idx `(booking_id)`, idx `(status)` |

### F. Shortages, Waitlist & Conflicts (3 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `shortage_alerts` | `id (UUID PK)`, `booking_id (FK bookings, nullable)`, `owner_business_id (FK rental_businesses)`, `equipment_id (FK equipment, nullable)`, `requested_category`, `required_date`, `requested_quantity INT`, `available_quantity INT`, `shortage_status`, `suggested_alternatives`, `suggested_time_slots`, `notes`, `created_at`, `updated_at` | `CHECK (requested_quantity >= 1)`, `CHECK (available_quantity >= 0)`, `CHECK shortage_status IN (...)`, idx `(owner_business_id, shortage_status)` |
| `waitlist_entries` | `id (UUID PK)`, `shortage_alert_id (FK shortage_alerts, nullable)`, `farmer_id (FK farmer_profiles)`, `owner_business_id (FK rental_businesses)`, `equipment_id (FK equipment)`, `requested_start_date_time`, `requested_end_date_time`, `requested_quantity INT`, `waitlist_status`, `resolved_booking_id (FK bookings, nullable)`, `notes`, `created_at`, `updated_at` | `CHECK (requested_end_date_time > requested_start_date_time)`, `CHECK (requested_quantity >= 1)`, idx `(owner_business_id, waitlist_status)`, idx `(equipment_id, requested_start_date_time)` |
| `booking_conflicts` | `id (UUID PK)`, `owner_business_id (FK rental_businesses)`, `equipment_id (FK equipment)`, `booking_a_id (FK bookings)`, `booking_b_id (FK bookings)`, `conflict_date`, `conflict_status`, `alternative_slots`, `resolution_notes`, `resolved_by_user_id (FK users)`, `detected_at`, `resolved_at` | `CHECK (booking_a_id < booking_b_id)` (prevents self-conflict and reverse duplicate pairs), `UNIQUE(booking_a_id, booking_b_id)`, idx `(owner_business_id, conflict_status)` |

### G. Breakdowns & Maintenance (3 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `breakdown_reports` | `id (UUID PK)`, `equipment_id (FK equipment)`, `owner_business_id (FK rental_businesses)`, `reported_by_operator_id (FK operator_profiles)`, `related_job_id (FK jobs, nullable)`, `affected_booking_id (FK bookings, nullable)`, `breakdown_date`, `issue_title`, `description`, `severity`, `breakdown_status`, `replacement_equipment_id (FK equipment, nullable)`, `expected_availability_date`, `resolution_notes`, `reviewed_by_user_id (FK users)`, `reviewed_at`, `created_at`, `updated_at` | `CHECK severity IN (...)`, `CHECK breakdown_status IN (...)`, idx `(owner_business_id, breakdown_status)`, idx `(equipment_id, breakdown_status)` |
| `maintenance_tasks` | `id (UUID PK)`, `equipment_id (FK equipment)`, `owner_business_id (FK rental_businesses)`, `assigned_operator_id (FK operator_profiles, nullable)`, `breakdown_report_id (FK breakdown_reports, nullable)`, `title`, `description`, `scheduled_date`, `expected_completion_date`, `task_status`, `cost_estimate NUMERIC(14,2)`, `completed_at`, `created_at`, `updated_at` | `CHECK (cost_estimate IS NULL OR cost_estimate >= 0)`, `CHECK task_status IN (...)`, idx `(owner_business_id, task_status)`, idx `(assigned_operator_id, task_status)` |
| `maintenance_records` | `id (UUID PK)`, `maintenance_task_id (FK maintenance_tasks)`, `equipment_id (FK equipment)`, `performed_by_user_id (FK users)`, `repair_notes`, `parts_replaced`, `actual_cost NUMERIC(14,2)`, `downtime_hours NUMERIC(12,2)`, `condition_after_repair`, `recorded_at` | `CHECK (actual_cost IS NULL OR actual_cost >= 0)`, `CHECK (downtime_hours IS NULL OR downtime_hours >= 0)`, idx `(maintenance_task_id)`, idx `(equipment_id, recorded_at DESC)` |

### H. Billing, Payments & Credit (4 tables)
| Table | Key Columns | Constraints & Indexes |
|---|---|---|
| `invoices` | `id (UUID PK)`, `invoice_number`, `booking_id (FK bookings)`, `farmer_id (FK farmer_profiles)`, `owner_business_id (FK rental_businesses)`, `issue_date`, `due_date`, `subtotal NUMERIC(14,2)`, `extra_charges NUMERIC(14,2)`, `tax_amount NUMERIC(14,2)`, `total_amount NUMERIC(14,2)`, `paid_amount NUMERIC(14,2)`, `outstanding_balance NUMERIC(14,2)`, `invoice_status`, `notes`, `created_at`, `updated_at` | `UNIQUE(invoice_number)`, `UNIQUE(booking_id)`, `CHECK (subtotal >= 0 AND extra_charges >= 0 AND tax_amount >= 0)`, `CHECK (total_amount >= 0 AND paid_amount >= 0 AND outstanding_balance >= 0)`, `CHECK (total_amount = subtotal + extra_charges + tax_amount)`, `CHECK (outstanding_balance = total_amount - paid_amount)`, idx `(owner_business_id, invoice_status)`, idx `(farmer_id, due_date)` |
| `invoice_items` | `id (UUID PK)`, `invoice_id (FK invoices)`, `description`, `quantity NUMERIC(12,2)`, `unit`, `unit_price NUMERIC(14,2)`, `amount NUMERIC(14,2)` | `CHECK (quantity > 0)`, `CHECK (unit_price >= 0)`, `CHECK (amount >= 0)`, idx `(invoice_id)` |
| `payments` | `id (UUID PK)`, `payment_reference`, `invoice_id (FK invoices)`, `booking_id (FK bookings)`, `farmer_id (FK farmer_profiles)`, `owner_business_id (FK rental_businesses)`, `amount NUMERIC(14,2)`, `payment_method`, `payment_status`, `external_reference`, `paid_at`, `recorded_by_user_id (FK users)`, `notes`, `created_at` | `UNIQUE(payment_reference)`, `CHECK (amount > 0)`, `CHECK payment_method IN (...)`, `CHECK payment_status IN (...)`, idx `(invoice_id)`, idx `(owner_business_id, payment_status)`, idx `(farmer_id, created_at DESC)` |
| `credit_records` | `id (UUID PK)`, `invoice_id (FK invoices)`, `farmer_id (FK farmer_profiles)`, `owner_business_id (FK rental_businesses)`, `total_amount NUMERIC(14,2)`, `settled_amount NUMERIC(14,2)`, `outstanding_amount NUMERIC(14,2)`, `due_date`, `credit_status`, `notes`, `created_at`, `updated_at` | `UNIQUE(invoice_id)`, `CHECK (total_amount >= 0 AND settled_amount >= 0 AND outstanding_amount >= 0)`, `CHECK (outstanding_amount = total_amount - settled_amount)`, `CHECK credit_status IN ('OPEN','PARTIALLY_SETTLED','SETTLED','OVERDUE')`, idx `(farmer_id, owner_business_id, credit_status)` |

> **Table count note:** 6 (Identity/Auth/System) + 6 (Profiles/Business) + 1 (Equipment) + 4 (Bookings/Groups) + 4 (Jobs/Execution/Disputes) + 3 (Shortages/Waitlist/Conflicts) + 3 (Breakdowns/Maintenance) + 4 (Billing/Credit) = **31 tables total** (corrected from earlier draft count — zero unnecessary tables, `owner_approval_reviews` folded into `owner_profiles`).

---

## 5. Verification Strategy (No Existing PostgreSQL DB Touched)

Because we will **not** connect to or modify any existing PostgreSQL database during Module 2:
1. **`PostgresMigrationValidationTest`** uses **PostgreSQL Testcontainers** (`postgres:15-alpine`, `@Testcontainers(disabledWithoutDocker = true)`) to execute **both `V1__initial_schema.sql` and `V2__booking_overlap_exclusion.sql`** against a real ephemeral PostgreSQL 15 container, validate all 31 JPA entities with Hibernate **`ddl-auto: validate`**, and test `EXCLUDE USING gist` overlap rejection, multi-unit allocation, unit-quantity trigger enforcement, `CHECK (booking_a_id < booking_b_id)`, and partial unique index behavior.
2. **Environment note:** Where Docker is unavailable, `PostgresMigrationValidationTest` is cleanly **skipped** (never reported as passed).
3. **`V1FlywayValidationTest`** additionally validates Flyway `V1` + Hibernate `ddl-auto: validate` on isolated in-memory H2 (`MODE=PostgreSQL`, `target: 1`) for fast local feedback — while explicitly noting that H2 alone does not test PostgreSQL-specific `V2` features (`btree_gist`, `EXCLUDE USING gist`, `tstzrange`, partial unique index, PL/pgSQL triggers).
