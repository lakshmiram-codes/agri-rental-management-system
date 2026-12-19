-- =============================================================================
-- AgriRent V1: Initial Normalized Schema (31 tables)
-- Target DB: PostgreSQL 15+
-- Notes:
--   * All timestamps use TIMESTAMP WITH TIME ZONE (stored in UTC).
--   * All monetary columns use NUMERIC(14, 2).
--   * All measurement columns (area, hours, meter, fuel, qty) use NUMERIC(12, 2).
--   * PostgreSQL-specific overlap exclusion (btree_gist + EXCLUDE USING gist
--     with tstzrange), partial unique index, and unit-quantity triggers live in
--     V2__booking_overlap_exclusion.sql.
--   * Zero GPS latitude/longitude columns exist in this schema.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- A. Identity, Auth & System (6 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE users (
    id              UUID PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL,
    phone           VARCHAR(25)  NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(30)  NOT NULL,
    account_status  VARCHAR(30)  NOT NULL,
    village         VARCHAR(120),
    district        VARCHAR(120),
    state           VARCHAR(120),
    avatar_url      VARCHAR(500),
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_phone UNIQUE (phone),
    CONSTRAINT chk_users_role CHECK (role IN ('FARMER', 'OPERATOR', 'OWNER', 'ADMIN')),
    CONSTRAINT chk_users_account_status CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'PENDING_APPROVAL', 'REJECTED'))
);

CREATE INDEX idx_users_role_status ON users (role, account_status);

CREATE TABLE revoked_tokens (
    id          UUID PRIMARY KEY,
    jti         VARCHAR(128) NOT NULL,
    user_id     UUID         NOT NULL,
    token_type  VARCHAR(20)  NOT NULL,
    expires_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_revoked_tokens_jti UNIQUE (jti),
    CONSTRAINT fk_revoked_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chk_revoked_tokens_type CHECK (token_type IN ('ACCESS', 'REFRESH'))
);

CREATE INDEX idx_revoked_tokens_expires_at ON revoked_tokens (expires_at);
CREATE INDEX idx_revoked_tokens_user_id ON revoked_tokens (user_id);

CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY,
    token_hash  VARCHAR(128) NOT NULL,
    user_id     UUID         NOT NULL,
    expires_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked     BOOLEAN      NOT NULL DEFAULT FALSE,
    revoked_at  TIMESTAMP WITH TIME ZONE,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_refresh_tokens_user_revoked ON refresh_tokens (user_id, revoked);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

CREATE TABLE notifications (
    id              UUID PRIMARY KEY,
    recipient_id    UUID         NOT NULL,
    recipient_role  VARCHAR(30)  NOT NULL,
    type            VARCHAR(30)  NOT NULL,
    title           VARCHAR(200) NOT NULL,
    message         TEXT         NOT NULL,
    link_to         VARCHAR(300),
    is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
    read_at         TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chk_notifications_recipient_role CHECK (recipient_role IN ('FARMER', 'OPERATOR', 'OWNER', 'ADMIN')),
    CONSTRAINT chk_notifications_type CHECK (type IN ('BOOKING', 'JOB', 'MAINTENANCE', 'BREAKDOWN', 'PAYMENT', 'INVOICE', 'APPROVAL', 'SYSTEM'))
);

CREATE INDEX idx_notifications_recipient_read_created ON notifications (recipient_id, is_read, created_at DESC);

CREATE TABLE audit_logs (
    id              UUID PRIMARY KEY,
    actor_id        UUID,
    actor_name      VARCHAR(150) NOT NULL,
    actor_role      VARCHAR(30)  NOT NULL,
    action          VARCHAR(100) NOT NULL,
    target_entity   VARCHAR(100) NOT NULL,
    target_id       VARCHAR(100),
    details         TEXT         NOT NULL,
    status          VARCHAR(20)  NOT NULL,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_audit_logs_actor_role CHECK (actor_role IN ('FARMER', 'OPERATOR', 'OWNER', 'ADMIN', 'SYSTEM')),
    CONSTRAINT chk_audit_logs_status CHECK (status IN ('SUCCESS', 'WARNING', 'FAILED'))
);

CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at DESC);
CREATE INDEX idx_audit_logs_target ON audit_logs (target_entity, target_id);
CREATE INDEX idx_audit_logs_actor_id ON audit_logs (actor_id);

CREATE TABLE platform_settings (
    id                          SMALLINT PRIMARY KEY,
    platform_name               VARCHAR(150) NOT NULL,
    support_email               VARCHAR(255) NOT NULL,
    support_phone               VARCHAR(25)  NOT NULL,
    default_currency            VARCHAR(10)  NOT NULL,
    require_owner_approval      BOOLEAN      NOT NULL DEFAULT TRUE,
    allow_group_bookings        BOOLEAN      NOT NULL DEFAULT TRUE,
    enable_conflict_warnings    BOOLEAN      NOT NULL DEFAULT TRUE,
    maintenance_mode            BOOLEAN      NOT NULL DEFAULT FALSE,
    max_booking_duration_hours  INTEGER      NOT NULL,
    updated_by_user_id          UUID,
    updated_at                  TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_platform_settings_updated_by FOREIGN KEY (updated_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_platform_settings_singleton CHECK (id = 1),
    CONSTRAINT chk_platform_settings_max_hours CHECK (max_booking_duration_hours > 0)
);

-- -----------------------------------------------------------------------------
-- B. Farmer, Owner & Operator Profiles (6 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE farmer_profiles (
    id            UUID PRIMARY KEY,
    user_id       UUID           NOT NULL,
    credit_limit  NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_farmer_profiles_user UNIQUE (user_id),
    CONSTRAINT fk_farmer_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chk_farmer_profiles_credit_limit CHECK (credit_limit >= 0)
);

CREATE TABLE farmer_fields (
    id                    UUID PRIMARY KEY,
    farmer_id             UUID           NOT NULL,
    field_name            VARCHAR(150)   NOT NULL,
    village               VARCHAR(120)   NOT NULL,
    district              VARCHAR(120)   NOT NULL,
    state                 VARCHAR(120),
    land_area             NUMERIC(12, 2) NOT NULL,
    area_unit             VARCHAR(20)    NOT NULL DEFAULT 'ACRE',
    soil_type             VARCHAR(80),
    crop_type             VARCHAR(80),
    location_description  TEXT,
    landmark              VARCHAR(255),
    notes                 TEXT,
    active                BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at            TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_farmer_fields_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE CASCADE,
    CONSTRAINT chk_farmer_fields_land_area CHECK (land_area > 0)
);

CREATE INDEX idx_farmer_fields_farmer_active ON farmer_fields (farmer_id, active);

CREATE TABLE owner_profiles (
    id                   UUID PRIMARY KEY,
    user_id              UUID        NOT NULL,
    approval_status      VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    review_notes         TEXT,
    reviewed_by_user_id  UUID,
    reviewed_at          TIMESTAMP WITH TIME ZONE,
    approved_at          TIMESTAMP WITH TIME ZONE,
    fleet_size_estimate  INTEGER     NOT NULL DEFAULT 0,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_owner_profiles_user UNIQUE (user_id),
    CONSTRAINT fk_owner_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_owner_profiles_reviewed_by FOREIGN KEY (reviewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_owner_profiles_approval_status CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT chk_owner_profiles_fleet_size CHECK (fleet_size_estimate >= 0)
);

CREATE INDEX idx_owner_profiles_approval_status ON owner_profiles (approval_status);

CREATE TABLE rental_businesses (
    id                 UUID PRIMARY KEY,
    owner_profile_id   UUID         NOT NULL,
    business_name      VARCHAR(200) NOT NULL,
    business_address   TEXT         NOT NULL,
    gst_or_reg_number  VARCHAR(80),
    service_area       VARCHAR(255) NOT NULL,
    active             BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at         TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_rental_businesses_owner_profile UNIQUE (owner_profile_id),
    CONSTRAINT uq_rental_businesses_gst UNIQUE (gst_or_reg_number),
    CONSTRAINT fk_rental_businesses_owner_profile FOREIGN KEY (owner_profile_id) REFERENCES owner_profiles (id) ON DELETE CASCADE
);

CREATE INDEX idx_rental_businesses_active ON rental_businesses (active);

CREATE TABLE business_locations (
    id                   UUID PRIMARY KEY,
    owner_business_id    UUID         NOT NULL,
    location_name        VARCHAR(150) NOT NULL,
    village              VARCHAR(120) NOT NULL,
    district             VARCHAR(120) NOT NULL,
    state                VARCHAR(120) NOT NULL,
    address_description  TEXT,
    is_primary           BOOLEAN      NOT NULL DEFAULT FALSE,
    active               BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_business_locations_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE CASCADE
);

CREATE INDEX idx_business_locations_business_active ON business_locations (owner_business_id, active);

CREATE TABLE operator_profiles (
    id                   UUID PRIMARY KEY,
    user_id              UUID         NOT NULL,
    owner_business_id    UUID,
    license_number       VARCHAR(100) NOT NULL,
    experience_years     INTEGER      NOT NULL DEFAULT 0,
    skills               TEXT,
    availability_status  VARCHAR(20)  NOT NULL DEFAULT 'AVAILABLE',
    active               BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_operator_profiles_user UNIQUE (user_id),
    CONSTRAINT uq_operator_profiles_license UNIQUE (license_number),
    CONSTRAINT fk_operator_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_operator_profiles_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE SET NULL,
    CONSTRAINT chk_operator_profiles_experience CHECK (experience_years >= 0),
    CONSTRAINT chk_operator_profiles_availability CHECK (availability_status IN ('AVAILABLE', 'ON_JOB', 'ON_LEAVE', 'INACTIVE'))
);

CREATE INDEX idx_operator_profiles_business_availability ON operator_profiles (owner_business_id, availability_status);

-- -----------------------------------------------------------------------------
-- C. Equipment Marketplace (1 table)
-- -----------------------------------------------------------------------------

CREATE TABLE equipment (
    id                     UUID PRIMARY KEY,
    owner_business_id      UUID           NOT NULL,
    business_location_id   UUID,
    equipment_name         VARCHAR(200)   NOT NULL,
    category               VARCHAR(40)    NOT NULL,
    model                  VARCHAR(120)   NOT NULL,
    description            TEXT,
    rental_price           NUMERIC(14, 2) NOT NULL,
    pricing_unit           VARCHAR(20)    NOT NULL,
    rental_price_per_hour  NUMERIC(14, 2),
    rental_price_per_acre  NUMERIC(14, 2),
    location_description   VARCHAR(255)   NOT NULL,
    quantity_total         INTEGER        NOT NULL DEFAULT 1,
    quantity_available     INTEGER        NOT NULL DEFAULT 1,
    availability_status    VARCHAR(30)    NOT NULL DEFAULT 'AVAILABLE',
    maintenance_status     VARCHAR(30)    NOT NULL DEFAULT 'GOOD',
    image_url              VARCHAR(500),
    horsepower             VARCHAR(50),
    year_of_manufacture    INTEGER,
    fuel_type              VARCHAR(40),
    active                 BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at             TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at             TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_equipment_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_equipment_business_location FOREIGN KEY (business_location_id) REFERENCES business_locations (id) ON DELETE SET NULL,
    CONSTRAINT chk_equipment_category CHECK (category IN ('TRACTOR', 'HARVESTER', 'ROTAVATOR', 'SEED_DRILL', 'SPRAYER', 'PLOUGH', 'THRESHER', 'CULTIVATOR', 'OTHER')),
    CONSTRAINT chk_equipment_pricing_unit CHECK (pricing_unit IN ('PER_HOUR', 'PER_ACRE', 'PER_DAY')),
    CONSTRAINT chk_equipment_prices CHECK (rental_price >= 0 AND (rental_price_per_hour IS NULL OR rental_price_per_hour >= 0) AND (rental_price_per_acre IS NULL OR rental_price_per_acre >= 0)),
    CONSTRAINT chk_equipment_quantities CHECK (quantity_total >= 1 AND quantity_available >= 0 AND quantity_available <= quantity_total),
    CONSTRAINT chk_equipment_availability CHECK (availability_status IN ('AVAILABLE', 'BOOKED', 'IN_USE', 'MAINTENANCE', 'UNAVAILABLE')),
    CONSTRAINT chk_equipment_maintenance CHECK (maintenance_status IN ('EXCELLENT', 'GOOD', 'NEEDS_SERVICE', 'OUT_OF_ORDER')),
    CONSTRAINT chk_equipment_year CHECK (year_of_manufacture IS NULL OR (year_of_manufacture >= 1950 AND year_of_manufacture <= 2100))
);

CREATE INDEX idx_equipment_business_active ON equipment (owner_business_id, active);
CREATE INDEX idx_equipment_cat_avail_active ON equipment (category, availability_status, active);
CREATE INDEX idx_equipment_location ON equipment (location_description);

-- -----------------------------------------------------------------------------
-- D. Bookings & Group Bookings (4 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE group_bookings (
    id                        UUID PRIMARY KEY,
    group_reference           VARCHAR(40)    NOT NULL,
    group_name                VARCHAR(200)   NOT NULL,
    leader_farmer_id          UUID           NOT NULL,
    equipment_id              UUID           NOT NULL,
    owner_business_id         UUID           NOT NULL,
    primary_booking_id        UUID,
    scheduled_start_date_time TIMESTAMP WITH TIME ZONE NOT NULL,
    scheduled_end_date_time   TIMESTAMP WITH TIME ZONE NOT NULL,
    total_land_area           NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    estimated_total_cost      NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    group_status              VARCHAR(30)    NOT NULL DEFAULT 'FORMING',
    notes                     TEXT,
    created_at                TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at                TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_group_bookings_reference UNIQUE (group_reference),
    CONSTRAINT uq_group_bookings_primary_booking UNIQUE (primary_booking_id),
    CONSTRAINT fk_group_bookings_leader FOREIGN KEY (leader_farmer_id) REFERENCES farmer_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_group_bookings_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE RESTRICT,
    CONSTRAINT fk_group_bookings_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT chk_group_bookings_window CHECK (scheduled_end_date_time > scheduled_start_date_time),
    CONSTRAINT chk_group_bookings_area CHECK (total_land_area >= 0),
    CONSTRAINT chk_group_bookings_cost CHECK (estimated_total_cost >= 0),
    CONSTRAINT chk_group_bookings_status CHECK (group_status IN ('FORMING', 'REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'))
);

CREATE INDEX idx_group_bookings_leader ON group_bookings (leader_farmer_id);
CREATE INDEX idx_group_bookings_business_status ON group_bookings (owner_business_id, group_status);

CREATE TABLE bookings (
    id                       UUID PRIMARY KEY,
    booking_reference        VARCHAR(40)    NOT NULL,
    booking_type             VARCHAR(20)    NOT NULL DEFAULT 'INDIVIDUAL',
    group_booking_id         UUID,
    farmer_id                UUID           NOT NULL,
    owner_business_id        UUID           NOT NULL,
    equipment_id             UUID           NOT NULL,
    field_id                 UUID,
    assigned_unit_number     INTEGER        NOT NULL DEFAULT 1,
    field_location_snapshot  TEXT           NOT NULL,
    start_date_time          TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date_time            TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_hours           NUMERIC(12, 2) NOT NULL,
    land_area                NUMERIC(12, 2) NOT NULL,
    area_unit                VARCHAR(20)    NOT NULL DEFAULT 'ACRE',
    estimated_cost           NUMERIC(14, 2) NOT NULL,
    final_cost               NUMERIC(14, 2),
    booking_status           VARCHAR(30)    NOT NULL DEFAULT 'PENDING',
    instructions             TEXT,
    rejection_reason         TEXT,
    created_at               TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at               TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_bookings_reference UNIQUE (booking_reference),
    CONSTRAINT fk_bookings_group FOREIGN KEY (group_booking_id) REFERENCES group_bookings (id) ON DELETE SET NULL,
    CONSTRAINT fk_bookings_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_field FOREIGN KEY (field_id) REFERENCES farmer_fields (id) ON DELETE SET NULL,
    CONSTRAINT chk_bookings_type CHECK (booking_type IN ('INDIVIDUAL', 'GROUP')),
    CONSTRAINT chk_bookings_unit_positive CHECK (assigned_unit_number >= 1),
    CONSTRAINT chk_bookings_window CHECK (end_date_time > start_date_time),
    CONSTRAINT chk_bookings_duration CHECK (duration_hours > 0),
    CONSTRAINT chk_bookings_land_area CHECK (land_area > 0),
    CONSTRAINT chk_bookings_costs CHECK (estimated_cost >= 0 AND (final_cost IS NULL OR final_cost >= 0)),
    CONSTRAINT chk_bookings_status CHECK (booking_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED', 'DISPUTED', 'CANCELLED'))
);

ALTER TABLE group_bookings
    ADD CONSTRAINT fk_group_bookings_primary_booking FOREIGN KEY (primary_booking_id) REFERENCES bookings (id) ON DELETE SET NULL;

CREATE INDEX idx_bookings_equipment_status_window ON bookings (equipment_id, booking_status, start_date_time, end_date_time);
CREATE INDEX idx_bookings_farmer_created ON bookings (farmer_id, created_at DESC);
CREATE INDEX idx_bookings_business_status ON bookings (owner_business_id, booking_status);

CREATE TABLE booking_status_history (
    id                  UUID PRIMARY KEY,
    booking_id          UUID        NOT NULL,
    status              VARCHAR(30) NOT NULL,
    note                TEXT,
    updated_by_user_id  UUID,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_booking_status_history_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_status_history_user FOREIGN KEY (updated_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_booking_status_history_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED', 'DISPUTED', 'CANCELLED'))
);

CREATE INDEX idx_booking_status_history_booking_created ON booking_status_history (booking_id, created_at);

CREATE TABLE group_booking_members (
    id                    UUID PRIMARY KEY,
    group_booking_id      UUID           NOT NULL,
    farmer_id             UUID,
    field_id              UUID,
    member_name           VARCHAR(150)   NOT NULL,
    phone                 VARCHAR(25)    NOT NULL,
    village               VARCHAR(120)   NOT NULL,
    district              VARCHAR(120),
    land_area             NUMERIC(12, 2) NOT NULL,
    allocated_cost_share  NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    participation_status  VARCHAR(20)    NOT NULL DEFAULT 'INVITED',
    confirmed_at          TIMESTAMP WITH TIME ZONE,
    created_at            TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_group_booking_members_phone UNIQUE (group_booking_id, phone),
    CONSTRAINT fk_group_booking_members_group FOREIGN KEY (group_booking_id) REFERENCES group_bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_group_booking_members_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE SET NULL,
    CONSTRAINT fk_group_booking_members_field FOREIGN KEY (field_id) REFERENCES farmer_fields (id) ON DELETE SET NULL,
    CONSTRAINT chk_group_booking_members_area CHECK (land_area > 0),
    CONSTRAINT chk_group_booking_members_share CHECK (allocated_cost_share >= 0),
    CONSTRAINT chk_group_booking_members_status CHECK (participation_status IN ('INVITED', 'CONFIRMED', 'DECLINED', 'REMOVED'))
);

CREATE INDEX idx_group_booking_members_group ON group_booking_members (group_booking_id);

-- -----------------------------------------------------------------------------
-- E. Jobs, Execution & Verification (4 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE jobs (
    id                         UUID PRIMARY KEY,
    booking_id                 UUID        NOT NULL,
    owner_business_id          UUID        NOT NULL,
    operator_id                UUID,
    equipment_id               UUID        NOT NULL,
    scheduled_start_date_time  TIMESTAMP WITH TIME ZONE NOT NULL,
    scheduled_end_date_time    TIMESTAMP WITH TIME ZONE NOT NULL,
    progress_percent           INTEGER     NOT NULL DEFAULT 0,
    job_status                 VARCHAR(20) NOT NULL DEFAULT 'ASSIGNED',
    assigned_at                TIMESTAMP WITH TIME ZONE,
    started_at                 TIMESTAMP WITH TIME ZONE,
    completed_at               TIMESTAMP WITH TIME ZONE,
    verification_status        VARCHAR(20) NOT NULL DEFAULT 'PENDING_REVIEW',
    verification_notes         TEXT,
    dispute_reason             TEXT,
    verified_by_user_id        UUID,
    verified_at                TIMESTAMP WITH TIME ZONE,
    created_at                 TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at                 TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_jobs_booking UNIQUE (booking_id),
    CONSTRAINT fk_jobs_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_jobs_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_jobs_operator FOREIGN KEY (operator_id) REFERENCES operator_profiles (id) ON DELETE SET NULL,
    CONSTRAINT fk_jobs_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE RESTRICT,
    CONSTRAINT fk_jobs_verified_by FOREIGN KEY (verified_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_jobs_window CHECK (scheduled_end_date_time > scheduled_start_date_time),
    CONSTRAINT chk_jobs_progress CHECK (progress_percent >= 0 AND progress_percent <= 100),
    CONSTRAINT chk_jobs_status CHECK (job_status IN ('ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_jobs_verification_status CHECK (verification_status IN ('PENDING_REVIEW', 'VERIFIED', 'DISPUTED'))
);

CREATE INDEX idx_jobs_operator_status ON jobs (operator_id, job_status);
CREATE INDEX idx_jobs_business_status ON jobs (owner_business_id, job_status);

CREATE TABLE job_execution_records (
    id                         UUID PRIMARY KEY,
    job_id                     UUID NOT NULL,
    start_time                 TIMESTAMP WITH TIME ZONE,
    completion_time            TIMESTAMP WITH TIME ZONE,
    working_hours              NUMERIC(12, 2),
    start_meter_reading        NUMERIC(12, 2),
    end_meter_reading          NUMERIC(12, 2),
    area_covered               NUMERIC(12, 2),
    diesel_consumption_liters  NUMERIC(12, 2),
    work_notes                 TEXT,
    submitted_at               TIMESTAMP WITH TIME ZONE,
    updated_at                 TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_job_execution_records_job UNIQUE (job_id),
    CONSTRAINT fk_job_execution_records_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE,
    CONSTRAINT chk_job_execution_meters CHECK (end_meter_reading IS NULL OR start_meter_reading IS NULL OR end_meter_reading >= start_meter_reading),
    CONSTRAINT chk_job_execution_hours CHECK (working_hours IS NULL OR working_hours >= 0),
    CONSTRAINT chk_job_execution_area CHECK (area_covered IS NULL OR area_covered >= 0),
    CONSTRAINT chk_job_execution_diesel CHECK (diesel_consumption_liters IS NULL OR diesel_consumption_liters >= 0)
);

CREATE TABLE job_evidence (
    id                   UUID PRIMARY KEY,
    execution_record_id  UUID         NOT NULL,
    file_name            VARCHAR(255) NOT NULL,
    reference_url        VARCHAR(500) NOT NULL,
    content_type         VARCHAR(100),
    notes                TEXT,
    uploaded_by_user_id  UUID         NOT NULL,
    uploaded_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_job_evidence_record FOREIGN KEY (execution_record_id) REFERENCES job_execution_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_job_evidence_user FOREIGN KEY (uploaded_by_user_id) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX idx_job_evidence_record_id ON job_evidence (execution_record_id);

CREATE TABLE work_disputes (
    id                   UUID PRIMARY KEY,
    booking_id           UUID        NOT NULL,
    job_id               UUID        NOT NULL,
    raised_by_farmer_id  UUID        NOT NULL,
    reason               TEXT        NOT NULL,
    status               VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    resolution_notes     TEXT,
    resolved_by_user_id  UUID,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    resolved_at          TIMESTAMP WITH TIME ZONE,
    CONSTRAINT fk_work_disputes_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_work_disputes_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE,
    CONSTRAINT fk_work_disputes_farmer FOREIGN KEY (raised_by_farmer_id) REFERENCES farmer_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_work_disputes_resolved_by FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_work_disputes_status CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'))
);

CREATE INDEX idx_work_disputes_booking_id ON work_disputes (booking_id);
CREATE INDEX idx_work_disputes_status ON work_disputes (status);

-- -----------------------------------------------------------------------------
-- F. Shortages, Waitlist & Conflicts (3 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE shortage_alerts (
    id                     UUID PRIMARY KEY,
    booking_id             UUID,
    owner_business_id      UUID        NOT NULL,
    equipment_id           UUID,
    requested_category     VARCHAR(40) NOT NULL,
    required_date          DATE        NOT NULL,
    requested_quantity     INTEGER     NOT NULL DEFAULT 1,
    available_quantity     INTEGER     NOT NULL DEFAULT 0,
    shortage_status        VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    suggested_alternatives TEXT,
    suggested_time_slots   TEXT,
    notes                  TEXT,
    created_at             TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at             TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_shortage_alerts_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE SET NULL,
    CONSTRAINT fk_shortage_alerts_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE CASCADE,
    CONSTRAINT fk_shortage_alerts_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE SET NULL,
    CONSTRAINT chk_shortage_alerts_qty CHECK (requested_quantity >= 1 AND available_quantity >= 0),
    CONSTRAINT chk_shortage_alerts_status CHECK (shortage_status IN ('OPEN', 'WAITLISTED', 'ALTERNATIVE_SUGGESTED', 'RESOLVED'))
);

CREATE INDEX idx_shortage_alerts_business_status ON shortage_alerts (owner_business_id, shortage_status);

CREATE TABLE waitlist_entries (
    id                         UUID PRIMARY KEY,
    shortage_alert_id          UUID,
    farmer_id                  UUID        NOT NULL,
    owner_business_id          UUID        NOT NULL,
    equipment_id               UUID        NOT NULL,
    requested_start_date_time  TIMESTAMP WITH TIME ZONE NOT NULL,
    requested_end_date_time    TIMESTAMP WITH TIME ZONE NOT NULL,
    requested_quantity         INTEGER     NOT NULL DEFAULT 1,
    waitlist_status            VARCHAR(20) NOT NULL DEFAULT 'WAITING',
    resolved_booking_id        UUID,
    notes                      TEXT,
    created_at                 TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at                 TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_waitlist_entries_shortage FOREIGN KEY (shortage_alert_id) REFERENCES shortage_alerts (id) ON DELETE SET NULL,
    CONSTRAINT fk_waitlist_entries_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE CASCADE,
    CONSTRAINT fk_waitlist_entries_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE CASCADE,
    CONSTRAINT fk_waitlist_entries_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE CASCADE,
    CONSTRAINT fk_waitlist_entries_resolved_booking FOREIGN KEY (resolved_booking_id) REFERENCES bookings (id) ON DELETE SET NULL,
    CONSTRAINT chk_waitlist_entries_window CHECK (requested_end_date_time > requested_start_date_time),
    CONSTRAINT chk_waitlist_entries_qty CHECK (requested_quantity >= 1),
    CONSTRAINT chk_waitlist_entries_status CHECK (waitlist_status IN ('WAITING', 'NOTIFIED', 'CONVERTED', 'CANCELLED', 'EXPIRED'))
);

CREATE INDEX idx_waitlist_entries_business_status ON waitlist_entries (owner_business_id, waitlist_status);
CREATE INDEX idx_waitlist_entries_equipment_start ON waitlist_entries (equipment_id, requested_start_date_time);

CREATE TABLE booking_conflicts (
    id                   UUID PRIMARY KEY,
    owner_business_id    UUID        NOT NULL,
    equipment_id         UUID        NOT NULL,
    booking_a_id         UUID        NOT NULL,
    booking_b_id         UUID        NOT NULL,
    conflict_date        DATE        NOT NULL,
    conflict_status      VARCHAR(30) NOT NULL DEFAULT 'DETECTED',
    alternative_slots    TEXT,
    resolution_notes     TEXT,
    resolved_by_user_id  UUID,
    detected_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    resolved_at          TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_booking_conflicts_pair UNIQUE (booking_a_id, booking_b_id),
    CONSTRAINT fk_booking_conflicts_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_conflicts_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_conflicts_a FOREIGN KEY (booking_a_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_conflicts_b FOREIGN KEY (booking_b_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_conflicts_resolved_by FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_booking_conflicts_ordered_pair CHECK (booking_a_id < booking_b_id),
    CONSTRAINT chk_booking_conflicts_status CHECK (conflict_status IN ('DETECTED', 'ALTERNATIVE_PROPOSED', 'RESOLVED'))
);

CREATE INDEX idx_booking_conflicts_business_status ON booking_conflicts (owner_business_id, conflict_status);

-- -----------------------------------------------------------------------------
-- G. Breakdowns & Maintenance (3 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE breakdown_reports (
    id                          UUID PRIMARY KEY,
    equipment_id                UUID         NOT NULL,
    owner_business_id           UUID         NOT NULL,
    reported_by_operator_id     UUID         NOT NULL,
    related_job_id              UUID,
    affected_booking_id         UUID,
    breakdown_date              DATE         NOT NULL,
    issue_title                 VARCHAR(200) NOT NULL,
    description                 TEXT         NOT NULL,
    severity                    VARCHAR(20)  NOT NULL,
    breakdown_status            VARCHAR(30)  NOT NULL DEFAULT 'REPORTED',
    replacement_equipment_id    UUID,
    expected_availability_date  DATE,
    resolution_notes            TEXT,
    reviewed_by_user_id         UUID,
    reviewed_at                 TIMESTAMP WITH TIME ZONE,
    created_at                  TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at                  TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_breakdown_reports_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE RESTRICT,
    CONSTRAINT fk_breakdown_reports_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_breakdown_reports_operator FOREIGN KEY (reported_by_operator_id) REFERENCES operator_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_breakdown_reports_job FOREIGN KEY (related_job_id) REFERENCES jobs (id) ON DELETE SET NULL,
    CONSTRAINT fk_breakdown_reports_booking FOREIGN KEY (affected_booking_id) REFERENCES bookings (id) ON DELETE SET NULL,
    CONSTRAINT fk_breakdown_reports_replacement FOREIGN KEY (replacement_equipment_id) REFERENCES equipment (id) ON DELETE SET NULL,
    CONSTRAINT fk_breakdown_reports_reviewed_by FOREIGN KEY (reviewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_breakdown_reports_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT chk_breakdown_reports_status CHECK (breakdown_status IN ('REPORTED', 'UNDER_REVIEW', 'MAINTENANCE_ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'))
);

CREATE INDEX idx_breakdown_reports_business_status ON breakdown_reports (owner_business_id, breakdown_status);
CREATE INDEX idx_breakdown_reports_equipment_status ON breakdown_reports (equipment_id, breakdown_status);

CREATE TABLE maintenance_tasks (
    id                        UUID PRIMARY KEY,
    equipment_id              UUID         NOT NULL,
    owner_business_id         UUID         NOT NULL,
    assigned_operator_id      UUID,
    breakdown_report_id       UUID,
    title                     VARCHAR(200) NOT NULL,
    description               TEXT         NOT NULL,
    scheduled_date            DATE         NOT NULL,
    expected_completion_date  DATE,
    task_status               VARCHAR(20)  NOT NULL DEFAULT 'SCHEDULED',
    cost_estimate             NUMERIC(14, 2),
    completed_at              TIMESTAMP WITH TIME ZONE,
    created_at                TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at                TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_maintenance_tasks_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE RESTRICT,
    CONSTRAINT fk_maintenance_tasks_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_maintenance_tasks_operator FOREIGN KEY (assigned_operator_id) REFERENCES operator_profiles (id) ON DELETE SET NULL,
    CONSTRAINT fk_maintenance_tasks_breakdown FOREIGN KEY (breakdown_report_id) REFERENCES breakdown_reports (id) ON DELETE SET NULL,
    CONSTRAINT chk_maintenance_tasks_cost CHECK (cost_estimate IS NULL OR cost_estimate >= 0),
    CONSTRAINT chk_maintenance_tasks_status CHECK (task_status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'))
);

CREATE INDEX idx_maintenance_tasks_business_status ON maintenance_tasks (owner_business_id, task_status);
CREATE INDEX idx_maintenance_tasks_operator_status ON maintenance_tasks (assigned_operator_id, task_status);

CREATE TABLE maintenance_records (
    id                      UUID PRIMARY KEY,
    maintenance_task_id     UUID NOT NULL,
    equipment_id            UUID NOT NULL,
    performed_by_user_id    UUID NOT NULL,
    repair_notes            TEXT NOT NULL,
    parts_replaced          TEXT,
    actual_cost             NUMERIC(14, 2),
    downtime_hours          NUMERIC(12, 2),
    condition_after_repair  VARCHAR(30),
    recorded_at             TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_maintenance_records_task FOREIGN KEY (maintenance_task_id) REFERENCES maintenance_tasks (id) ON DELETE CASCADE,
    CONSTRAINT fk_maintenance_records_equipment FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE RESTRICT,
    CONSTRAINT fk_maintenance_records_user FOREIGN KEY (performed_by_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT chk_maintenance_records_cost CHECK (actual_cost IS NULL OR actual_cost >= 0),
    CONSTRAINT chk_maintenance_records_downtime CHECK (downtime_hours IS NULL OR downtime_hours >= 0),
    CONSTRAINT chk_maintenance_records_condition CHECK (condition_after_repair IS NULL OR condition_after_repair IN ('EXCELLENT', 'GOOD', 'NEEDS_SERVICE', 'OUT_OF_ORDER'))
);

CREATE INDEX idx_maintenance_records_task_id ON maintenance_records (maintenance_task_id);
CREATE INDEX idx_maintenance_records_equipment_recorded ON maintenance_records (equipment_id, recorded_at DESC);

-- -----------------------------------------------------------------------------
-- H. Billing, Payments & Credit (4 tables)
-- -----------------------------------------------------------------------------

CREATE TABLE invoices (
    id                   UUID PRIMARY KEY,
    invoice_number       VARCHAR(40)    NOT NULL,
    booking_id           UUID           NOT NULL,
    farmer_id            UUID           NOT NULL,
    owner_business_id    UUID           NOT NULL,
    issue_date           DATE           NOT NULL,
    due_date             DATE           NOT NULL,
    subtotal             NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    extra_charges        NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    tax_amount           NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_amount         NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    paid_amount          NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    outstanding_balance  NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    invoice_status       VARCHAR(20)    NOT NULL DEFAULT 'ISSUED',
    notes                TEXT,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_invoices_number UNIQUE (invoice_number),
    CONSTRAINT uq_invoices_booking UNIQUE (booking_id),
    CONSTRAINT fk_invoices_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT chk_invoices_due_date CHECK (due_date >= issue_date),
    CONSTRAINT chk_invoices_non_negative CHECK (subtotal >= 0 AND extra_charges >= 0 AND tax_amount >= 0 AND total_amount >= 0 AND paid_amount >= 0 AND outstanding_balance >= 0),
    CONSTRAINT chk_invoices_total CHECK (total_amount = subtotal + extra_charges + tax_amount),
    CONSTRAINT chk_invoices_balance CHECK (outstanding_balance = total_amount - paid_amount),
    CONSTRAINT chk_invoices_status CHECK (invoice_status IN ('ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'))
);

CREATE INDEX idx_invoices_business_status ON invoices (owner_business_id, invoice_status);
CREATE INDEX idx_invoices_farmer_due ON invoices (farmer_id, due_date);

CREATE TABLE invoice_items (
    id           UUID PRIMARY KEY,
    invoice_id   UUID           NOT NULL,
    description  VARCHAR(255)   NOT NULL,
    quantity     NUMERIC(12, 2) NOT NULL,
    unit         VARCHAR(40)    NOT NULL,
    unit_price   NUMERIC(14, 2) NOT NULL,
    amount       NUMERIC(14, 2) NOT NULL,
    CONSTRAINT fk_invoice_items_invoice FOREIGN KEY (invoice_id) REFERENCES invoices (id) ON DELETE CASCADE,
    CONSTRAINT chk_invoice_items_qty CHECK (quantity > 0),
    CONSTRAINT chk_invoice_items_prices CHECK (unit_price >= 0 AND amount >= 0)
);

CREATE INDEX idx_invoice_items_invoice_id ON invoice_items (invoice_id);

CREATE TABLE payments (
    id                   UUID PRIMARY KEY,
    payment_reference    VARCHAR(40)    NOT NULL,
    invoice_id           UUID           NOT NULL,
    booking_id           UUID           NOT NULL,
    farmer_id            UUID           NOT NULL,
    owner_business_id    UUID           NOT NULL,
    amount               NUMERIC(14, 2) NOT NULL,
    payment_method       VARCHAR(20)    NOT NULL,
    payment_status       VARCHAR(20)    NOT NULL,
    external_reference   VARCHAR(120),
    paid_at              TIMESTAMP WITH TIME ZONE,
    recorded_by_user_id  UUID           NOT NULL,
    notes                TEXT,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_payments_reference UNIQUE (payment_reference),
    CONSTRAINT fk_payments_invoice FOREIGN KEY (invoice_id) REFERENCES invoices (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT chk_payments_method CHECK (payment_method IN ('UPI', 'BANK_TRANSFER', 'CASH', 'CARD', 'CREDIT')),
    CONSTRAINT chk_payments_status CHECK (payment_status IN ('PENDING', 'PARTIALLY_PAID', 'PAID', 'FAILED', 'OVERDUE', 'REFUNDED'))
);

CREATE INDEX idx_payments_invoice_id ON payments (invoice_id);
CREATE INDEX idx_payments_business_status ON payments (owner_business_id, payment_status);
CREATE INDEX idx_payments_farmer_created ON payments (farmer_id, created_at DESC);

CREATE TABLE credit_records (
    id                  UUID PRIMARY KEY,
    invoice_id          UUID           NOT NULL,
    farmer_id           UUID           NOT NULL,
    owner_business_id   UUID           NOT NULL,
    total_amount        NUMERIC(14, 2) NOT NULL,
    settled_amount      NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    outstanding_amount  NUMERIC(14, 2) NOT NULL,
    due_date            DATE           NOT NULL,
    credit_status       VARCHAR(25)    NOT NULL DEFAULT 'OPEN',
    notes               TEXT,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_credit_records_invoice UNIQUE (invoice_id),
    CONSTRAINT fk_credit_records_invoice FOREIGN KEY (invoice_id) REFERENCES invoices (id) ON DELETE RESTRICT,
    CONSTRAINT fk_credit_records_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles (id) ON DELETE RESTRICT,
    CONSTRAINT fk_credit_records_business FOREIGN KEY (owner_business_id) REFERENCES rental_businesses (id) ON DELETE RESTRICT,
    CONSTRAINT chk_credit_records_amounts CHECK (total_amount >= 0 AND settled_amount >= 0 AND outstanding_amount >= 0),
    CONSTRAINT chk_credit_records_balance CHECK (outstanding_amount = total_amount - settled_amount),
    CONSTRAINT chk_credit_records_status CHECK (credit_status IN ('OPEN', 'PARTIALLY_SETTLED', 'SETTLED', 'OVERDUE'))
);

CREATE INDEX idx_credit_records_farmer_business_status ON credit_records (farmer_id, owner_business_id, credit_status);
