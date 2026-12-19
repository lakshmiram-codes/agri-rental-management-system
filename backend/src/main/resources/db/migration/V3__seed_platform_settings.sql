-- =============================================================================
-- AgriRent V3: Seed Singleton Platform Settings Row (id = 1)
-- Notes:
--   * Inserts ONLY the default platform_settings singleton row idempotently.
--   * Contains NO admin accounts, NO passwords, NO password hashes, and NO fake data.
--   * Does NOT modify V1 or V2 migrations.
-- =============================================================================

INSERT INTO platform_settings (
    id,
    platform_name,
    support_email,
    support_phone,
    default_currency,
    require_owner_approval,
    allow_group_bookings,
    enable_conflict_warnings,
    maintenance_mode,
    max_booking_duration_hours,
    updated_by_user_id,
    updated_at
)
VALUES (
    1,
    'AgriRent',
    'support@agrirent.local',
    '+91-0000000000',
    'INR',
    TRUE,
    TRUE,
    TRUE,
    FALSE,
    24,
    NULL,
    CURRENT_TIMESTAMP
)
ON CONFLICT (id) DO NOTHING;
