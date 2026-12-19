# AgriRent Backend — Setup Guide

## 1. Prerequisites (Verified Environment)

- **Java:** **JDK 21** (required by `pom.xml`: `<java.version>21</java.version>`).
  - On this machine, default `PATH` points to JDK 25, while JDK 21 is installed at:
    ```text
    C:\Program Files\Java\jdk-21.0.11
    ```
  - Always set `JAVA_HOME` to JDK 21 before running Maven commands.
- **Maven:** Included via **Maven Wrapper** (`backend/mvnw.cmd` / `backend/mvnw`, configured for Apache Maven `3.9.16`). No global `mvn` installation required.
- **Database:** **PostgreSQL 15** (installed and running locally on port `5432`, service `postgresql-x64-15`).
- **Docker (optional for Testcontainers):** Required **only** to execute `PostgresMigrationValidationTest` (`postgres:15-alpine`). Not currently installed on this machine, so that test is cleanly **skipped** during local runs.

---

## 2. Environment Variables

Copy [`.env.example`](../.env.example) to `.env` (git-ignored) or export variables in your shell before running the default PostgreSQL profile:

| Variable | Required | Default | Description |
|---|---|---|---|
| `SERVER_PORT` | No | `8080` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | No | `default` | Use `test` for isolated H2 tests |
| `DB_URL` | Yes | — | Example: `jdbc:postgresql://localhost:5432/agrirent` |
| `DB_USERNAME` | Yes | — | PostgreSQL username |
| `DB_PASSWORD` | Yes | — | PostgreSQL password (never commit) |
| `JWT_SECRET` | Yes | — | **Base64-encoded** HMAC secret, minimum 32 bytes (256 bits) |
| `JWT_EXPIRATION` | No | `86400000` | Access token TTL in ms (24 hours default) |
| `JWT_REFRESH_EXPIRATION` | No | `604800000` | Refresh token TTL in ms (7 days default) |
| `CORS_ALLOWED_ORIGINS` | No | `http://localhost:5173` | Comma-separated origins (never `*` with credentials) |

> **Generate a strong Base64 JWT secret (PowerShell):**
> ```powershell
> [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
> ```
> Never commit secrets or hardcode credentials in `application.yml`.

---

## 3. PostgreSQL 15 Database Provisioning

1. Create a **new, dedicated** empty database (do not point Flyway at an unrelated existing database):
   ```sql
   CREATE DATABASE agrirent;
   ```
2. Flyway runs automatically on startup (`ddl-auto: validate`, `baseline-on-migrate: false`, `validate-on-migrate: true`):
   - **`V1__initial_schema.sql`** — Creates all 31 normalized tables, FKs, uniques, `CHECK` constraints, B-tree indexes, `TIMESTAMPTZ` columns, and `NUMERIC(14,2)` money columns.
   - **`V2__booking_overlap_exclusion.sql`** — Installs `btree_gist`, adds `excl_bookings_no_overlap` (`EXCLUDE USING gist` on `tstzrange`), adds partial unique index `uq_group_booking_members_group_farmer`, and adds unit-quantity triggers (`trg_bookings_check_unit_quantity`, `trg_equipment_check_quantity_reduction`).
   - **`V3__seed_platform_settings.sql`** — Idempotently inserts **only** the singleton `platform_settings` row (`id = 1`) using `ON CONFLICT (id) DO NOTHING`. **No admin accounts or passwords are seeded.**

> **Admin account provisioning:** Public registration forbids `ADMIN` (`403 Forbidden`). Provision the initial administrator through a controlled out-of-band process (inserting a BCrypt-hashed password directly into `users` with `role = 'ADMIN'` and `account_status = 'ACTIVE'`).

---

## 4. Running Tests

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.11"
cd backend
.\mvnw.cmd test -B
```

- Runs under the `test` profile (`application-test.yml`): isolated in-memory **H2 (`MODE=PostgreSQL`)**, Flyway `target: "1"` (skips PostgreSQL-only `V2` and `V3` `ON CONFLICT` syntax on H2), Hibernate **`ddl-auto: validate`**.
- **Testcontainers (`PostgresMigrationValidationTest`):** Annotated with `@Testcontainers(disabledWithoutDocker = true)`. Runs automatically in any environment with Docker to execute **all 3 migrations (`V1` + `V2` + `V3`)** against real `postgres:15-alpine`, validate all 31 JPA entities, and test `EXCLUDE USING gist`, partial unique index, and PL/pgSQL triggers.
- **Current local status:** Docker CLI is not installed on this machine, so `PostgresMigrationValidationTest` is **skipped** (reported honestly as `Skipped: 1`, never as passed).

---

## 5. Starting the Backend Locally

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.11"
$env:DB_URL = "jdbc:postgresql://localhost:5432/agrirent"
$env:DB_USERNAME = "your_pg_user"
$env:DB_PASSWORD = "your_pg_password"
$env:JWT_SECRET = "<your-base64-secret-at-least-32-bytes>"
cd backend
.\mvnw.cmd spring-boot:run
```

---

## 6. Swagger UI & OpenAPI Spec

- **Base API URL:** `http://localhost:8080/api`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **OpenAPI JSON:** `http://localhost:8080/v3/api-docs`
- Click **Authorize** in Swagger UI and paste your JWT access token (without the `Bearer ` prefix).

---

## 7. Postman Collection

Import [`backend/postman/AgriRent_API_Collection.json`](../postman/AgriRent_API_Collection.json) into Postman. All URLs, credentials, tokens, and resource IDs use **collection variables** — no real passwords or tokens are hardcoded.

---

## 8. Unconfigured / Intentionally Excluded Integrations

- **Email / SMS delivery:** Not configured. `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` return `501 Not Implemented`.
- **Payment gateway (UPI / bank / card processing):** Not configured. `/api/invoices` and `/api/payments/record` perform **manual tracking only** (`TRACKING_ONLY_NO_GATEWAY`).
- **GPS / Maps / Distance calculation:** Not configured. All locations are text-only (`gpsConfigured: false`).
- **Distributed rate limiting:** `LoginRateLimiter` is in-memory (single-instance).
- **Odoo integration:** Not required / standalone Spring Boot + PostgreSQL build.
