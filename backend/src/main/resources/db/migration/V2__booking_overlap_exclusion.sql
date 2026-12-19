-- =============================================================================
-- AgriRent V2: PostgreSQL-Specific Integrity Constraints & Overlap Protection
-- Target DB: PostgreSQL 15+
-- Includes:
--   1. btree_gist extension for composite GiST exclusion constraints.
--   2. Active booking non-overlap constraint using tstzrange(start, end, '[)').
--   3. Partial unique index preventing duplicate registered farmers in a group.
--   4. Trigger enforcing bookings.assigned_unit_number <= equipment.quantity_total
--      and preventing quantity_total reduction below active unit allocations.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Prevent overlapping active bookings on the same equipment unit slot.
-- Half-open interval '[)' permits back-to-back bookings (e.g. 08:00-10:00 and 10:00-12:00).
ALTER TABLE bookings
    ADD CONSTRAINT excl_bookings_no_overlap
    EXCLUDE USING gist (
        equipment_id WITH =,
        assigned_unit_number WITH =,
        tstzrange(start_date_time, end_date_time, '[)') WITH &&
    )
    WHERE (booking_status IN ('APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS'));

-- Prevent a registered farmer from appearing twice in the same group booking
-- while still allowing multiple invited non-registered rows with farmer_id IS NULL.
CREATE UNIQUE INDEX uq_group_booking_members_group_farmer
    ON group_booking_members (group_booking_id, farmer_id)
    WHERE farmer_id IS NOT NULL;

-- Enforce bookings.assigned_unit_number <= equipment.quantity_total atomically.
CREATE OR REPLACE FUNCTION fn_check_booking_unit_within_quantity()
RETURNS TRIGGER AS $$
DECLARE
    v_quantity_total INTEGER;
BEGIN
    -- Lock equipment row to prevent races with concurrent quantity_total updates.
    SELECT quantity_total INTO v_quantity_total
    FROM equipment
    WHERE id = NEW.equipment_id
    FOR KEY SHARE;

    IF v_quantity_total IS NULL THEN
        RAISE EXCEPTION 'Equipment % not found for booking unit allocation check', NEW.equipment_id
            USING ERRCODE = 'foreign_key_violation';
    END IF;

    IF NEW.assigned_unit_number < 1 OR NEW.assigned_unit_number > v_quantity_total THEN
        RAISE EXCEPTION 'assigned_unit_number (%) exceeds equipment quantity_total (%) for equipment %',
            NEW.assigned_unit_number, v_quantity_total, NEW.equipment_id
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bookings_check_unit_quantity
    BEFORE INSERT OR UPDATE OF equipment_id, assigned_unit_number, booking_status
    ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION fn_check_booking_unit_within_quantity();

-- Prevent reducing equipment.quantity_total below any active allocated unit number.
CREATE OR REPLACE FUNCTION fn_check_equipment_quantity_reduction()
RETURNS TRIGGER AS $$
DECLARE
    v_max_allocated_unit INTEGER;
BEGIN
    IF NEW.quantity_total < OLD.quantity_total THEN
        SELECT MAX(assigned_unit_number) INTO v_max_allocated_unit
        FROM bookings
        WHERE equipment_id = NEW.id
          AND booking_status IN ('APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS');

        IF v_max_allocated_unit IS NOT NULL AND NEW.quantity_total < v_max_allocated_unit THEN
            RAISE EXCEPTION 'Cannot reduce quantity_total (%) below active allocated unit number (%) for equipment %',
                NEW.quantity_total, v_max_allocated_unit, NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_equipment_check_quantity_reduction
    BEFORE UPDATE OF quantity_total
    ON equipment
    FOR EACH ROW
    EXECUTE FUNCTION fn_check_equipment_quantity_reduction();
