# AgriRent Entity-Relationship Diagram

**Database:** PostgreSQL 15+ (verified on PostgreSQL 19.0)  
**Schema Source:** [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) & Flyway migrations (`V1`–`V3`)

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
