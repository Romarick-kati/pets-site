# Project status

Last updated: 2026-12-07

## Database provider update
- [x] Use the client's existing Supabase project as the hosted PostgreSQL provider.
- [x] Preserve the original relational data model in `server/prisma/schema.prisma`, including the handover table names (`users`, `customer_profiles`, `breeds_or_types`, etc.) and snake_case columns.
- [x] Remove Docker Compose and the API Dockerfile; Docker is not part of local setup.
- [x] Add the requested `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` environment names.
- [x] Document that Prisma/Express require the separate Supabase PostgreSQL connection string (`DATABASE_URL`).
- [ ] Obtain the database password/connection string from Supabase Project Settings → Database → Connect.
- [ ] Apply and verify Prisma migrations against the user's Supabase project.

## Phase checklist
- [x] Inspect handover and public reference UX patterns
- [x] Create PROJECT_STATUS.md, CLIENT_INPUTS.md, ARCHITECTURE.md and README.md
- [x] Scaffold React/Vite and Express/Prisma monorepo
- [x] Define PostgreSQL data model and Prisma seed script
- [x] Implement API endpoints for public listings, categories, breed/type directory, FAQs, blog, enquiries and newsletter
- [x] Implement Argon2id registration/login, PostgreSQL-backed server-side sessions, customer profile, favourites and enquiry history
- [x] Implement protected admin overview, listing create/publish/archive, enquiry status, user listing, categories and audit-log read endpoints
- [x] Implement responsive public homepage, listing browse/detail, directory, content pages, FAQ, contact, blog, auth, account and admin UI
- [x] Add validation, rate limiting, origin checks, security headers and role/ownership checks for account endpoints
- [x] Remove all Docker Compose setup and commands
- [ ] Finish complete admin CMS (pages/blog/FAQs/media/testimonials/settings CRUD, user role management)
- [ ] Complete password reset email/token workflow and email notifications
- [ ] Complete object storage upload integration and media manager
- [ ] Complete all automated UI/API/E2E and accessibility tests
- [ ] Install dependencies, apply Prisma migration, seed and verify production build against Supabase
- [ ] Configure production hosting, domain, TLS, monitoring and backups

## Verification performed
- Previous syntax checks passed for server JavaScript, Vite config and React JSX.
- Package JSON files parse as valid JSON.
- Dependency installation and runtime tests were not completed because npm registry DNS/network access was unavailable in the previous workspace run.
- No connection to the user's Supabase project has been made; the database password/connection string has not been supplied.

## Exact commands (Windows PowerShell, from project root)
1. `Copy-Item .env.example .env`
2. Set `DATABASE_URL` to the PostgreSQL connection string copied from Supabase Project Settings → Database → Connect. Replace its password placeholder. Keep credentials server-side.
3. Set a random `SESSION_SECRET` (at least 32 characters) and a secure initial admin password.
4. `npm install`
5. `npm run db:migrate --workspace server -- --name init`
6. `npm run db:seed --workspace server` (optional demo records)
7. `npm run dev`
8. `npm test`
9. `npm run build`

Frontend: http://localhost:5173 · API health: http://localhost:4000/api/v1/health · Admin: http://localhost:5173/admin/login

## Remaining blockers / client input
- Supabase PostgreSQL connection string and database password are required for Prisma migrations and API database access. The project URL and publishable key alone do not authenticate a direct PostgreSQL connection.
- Brand assets, approved copy, listing data, legal policies, email/media credentials, hosting and domain are missing.
- Business model and supplier participation are unconfirmed. Supplier features, payments, delivery and guarantees remain disabled.

## Netlify and visitor preferences update (2026-12-24)
- [x] Add a Netlify Function entry point for the existing Express API (`netlify/functions/api.mjs`).
- [x] Configure Netlify to publish the Vite client and route `/api/*` requests to the API function.
- [x] Set the production frontend API base to the same-origin `/api/v1` path.
- [x] Add a light/dark theme switch; light mode remains the default and the preference is stored in the browser.
- [x] Add English/French language selection across the rendered site using Google's page translation script. Machine translation quality and availability depend on the third-party service and browser access.
- [x] Add Supabase Storage-backed production image upload/delete support; local filesystem remains the development mode.
- [x] Document the Netlify build settings and required environment variables.
- [ ] Install and verify all dependencies in this environment. The supplied workspace's `node_modules` is incomplete and npm registry access timed out; Vite build and automated tests could not complete.
- [ ] Configure Netlify environment variables, Google OAuth origins, Resend sender/domain, Supabase database and Storage bucket, AdSense approval and publisher authorization.
- [ ] Apply Prisma migrations and run an end-to-end production smoke test after credentials are configured.
