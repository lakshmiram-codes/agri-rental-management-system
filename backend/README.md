# AgriRent Backend

REST API backend for **AgriRent – Agricultural Equipment Rental Management System**, built with **Java 21**, **Spring Boot 3.4.5**, **Spring Security + JWT**, **Spring Data JPA**, **Flyway**, **PostgreSQL 15**, **springdoc-openapi**, and **Maven**.

## Architecture

Layered package structure under `com.agrirent`:
- `config/` — CORS, OpenAPI (and Security in Module 3)
- `security/` — JWT authentication & authorization (Module 3)
- `common/` — Response envelopes (`ApiResponse`, `ApiError`, `PaginatedResponse`), domain enums, exceptions, `GlobalExceptionHandler`, utilities
- `entity/`, `repository/`, `dto/`, `mapper/`, `service/`, `controller/`, `validation/` — Domain layers added incrementally per module

## Environment Configuration

Copy `.env.example` to `.env` (or export environment variables):
- `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`
- `JWT_SECRET` (Base64-encoded secret, 256-bit minimum), `JWT_EXPIRATION`
- `CORS_ALLOWED_ORIGINS` (default `http://localhost:5173`)
- `SERVER_PORT` (default `8080`)

No secrets are hardcoded in source code or committed config files.

## Running & Testing (Java 21)

Ensure `JAVA_HOME` points to JDK 21 (e.g., `C:\Program Files\Java\jdk-21.0.11`):

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.11"
cd backend
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Run tests with the isolated `test` profile (H2 in PostgreSQL compatibility mode, no live PostgreSQL required):

```powershell
.\mvnw.cmd test -Dspring.profiles.active=test
```

## API Documentation

When running locally with security configured:
- Base URL: `http://localhost:8080/api`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`

## Note on Current Module

Module 1 establishes the project scaffold, configuration, response/error contracts, domain enums, and exception handling. Database migrations and entities begin in **Module 2**, and JWT authentication / `SecurityConfig` begin in **Module 3**.
