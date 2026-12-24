# Architecture

## Structure
- `client/`: React 18 + Vite, JavaScript, React Router, responsive design tokens and accessible reusable components.
- `server/`: Express REST API (`/api/v1`), Zod boundary validation, Argon2id passwords, server-side sessions, rate limits and role checks.
- `server/prisma/`: Prisma schema and migrations for the Supabase-hosted PostgreSQL database.

## Database provider and schema
Supabase is the hosted PostgreSQL provider for this project. The application preserves the relational model specified in the client handover and represented in `server/prisma/schema.prisma`; it does not replace it with a different schema or a local Docker database. UUID primary keys, relational foreign keys, unique constraints, indexes, timestamps, and JSONB fields for flexible attributes remain part of the design.

The Express API and PostgreSQL session store connect to Supabase PostgreSQL through `DATABASE_URL`, obtained from Supabase Project Settings → Database → Connect. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are the requested public Supabase project/client settings; they are not a PostgreSQL connection string. The database password must remain server-side and must never be exposed in a `NEXT_PUBLIC_*` variable.

## Data and trust boundaries
PostgreSQL is the source of truth for users, categories, listings, media metadata, favourites, enquiries, pages, FAQs, testimonials, newsletter consent and audit logs. Images are represented by storage keys/URLs; binary media is not stored in PostgreSQL. Public queries expose only published listings and safe supplier/location fields. Admin APIs enforce role checks server-side.

## Decisions and assumptions
- Prisma ORM selected over Drizzle.
- Supplier model is feature-flagged and not assumed. Supplier accounts and workflows are not exposed in the initial public UI.
- Pet category is configurable; seed data is demo-only and clearly labelled.
- Prices are nullable and display only when present.
- Email and object storage have integration boundaries but are disabled until client credentials exist.
- No payment, delivery, health guarantee, verification or breeder-screening claim is enabled.
- Session cookies are HttpOnly, SameSite=Lax and Secure in production. The development memory store is not used; sessions are stored in the same Supabase PostgreSQL database.

## Reference UX observations
The public reference presents a warm, photo-led landing page, prominent listing discovery, breed/type browsing, a guided customer journey, standards/trust content, stories, care/editorial resources and FAQs. These are broad information-architecture patterns, not copied content or assets. Client-approved business facts and copy replace all placeholders.

## API
REST endpoints are versioned under `/api/v1`. Responses use `{ data }` or `{ error }`. Validation is performed at API boundaries. See `server/src/routes.js` and the API's `/docs` endpoint for the route inventory.

## Production hardening still required
Configure a strong random `SESSION_SECRET`, HTTPS, secure cookie settings, reverse-proxy trust, email delivery, upload scanning and object storage. Add a production-grade CSRF token strategy if the frontend/API origin arrangement changes. Add MFA for administrators and a formal account recovery flow before public launch. Confirm the Supabase connection mode and connection limits for the selected hosting provider.
