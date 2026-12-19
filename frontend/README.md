# AgriRent Frontend

Multi-vendor agricultural equipment rental management frontend built with **React + TypeScript (strict)**, **Vite**, **Tailwind CSS**, **React Router DOM**, **Axios**, and **Lucide React**.

## Roles
- **Farmer** — browse equipment, book individually or in groups, verify work, manage payments and credit.
- **Operator** — execute assigned jobs, record completion metrics, report breakdowns, update maintenance tasks.
- **Owner** — manage equipment and operators, approve/schedule bookings, resolve shortages & conflicts, handle billing and analytics.
- **Admin** — oversee users, owner approvals, platform monitoring, audit logs, and settings (isolated from private vendor financials).

## Environment Setup
Copy `.env.example` to `.env` and update values as needed:
```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_USE_MOCK_DATA=true
VITE_APP_NAME=AgriRent
```

## Scripts
- `npm run dev` — start Vite dev server
- `npm run typecheck` — run `tsc --noEmit`
- `npm run build` — type-check and build for production
- `npm run preview` — preview production build locally

## Notes
- Frontend role-based routing is for UX only; authentication and authorization must be enforced by the Spring Boot backend.
- Temporary local preview authentication and sample data are kept strictly separated from Axios API services.
- Endpoint paths are placeholders until the backend developer confirms the final API contract.

