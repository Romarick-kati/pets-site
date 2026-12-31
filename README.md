# Pawvilla — Pet Marketplace

A brand-neutral pet marketplace application built with React/Vite, Express, and the client's existing Supabase PostgreSQL project. The visual identity and demo content are placeholders until approved client assets and business information are supplied.

## Database decision

**Supabase is the hosted PostgreSQL provider.** The relational database design remains the one specified in `custom_pet_marketplace_claude_handover.md` and implemented in `server/prisma/schema.prisma`: UUID primary keys, foreign keys, constraints, indexes, timestamps, relational tables, and JSONB only for flexible attributes.

The application API continues to use Prisma and the server-side session store connects to the same Supabase PostgreSQL database. The Supabase project URL and publishable key are included under the exact `NEXT_PUBLIC_*` names requested. They are public client configuration, not PostgreSQL credentials. Prisma and the Express session store require the separate PostgreSQL connection string from Supabase **Project Settings → Database → Connect**.

Do not put a database password, Supabase secret key, or service-role key in `NEXT_PUBLIC_*` variables or source control.

## Requirements

- Node.js 20+
- npm 10+
- Access to the existing Supabase project
- Supabase PostgreSQL connection string and database password

No Docker or Docker Compose is used or required.

## Local setup (Windows PowerShell)

1. Copy the environment template:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Open `.env` and replace `[YOUR-DATABASE-PASSWORD]` in `DATABASE_URL` with the database password for the existing Supabase project. Use the exact connection string shown by Supabase under **Project Settings → Database → Connect**. Keep the `sslmode=require` option.
3. Replace `SESSION_SECRET` with a random value of at least 32 characters. Change the initial admin password before using the application beyond local development.
4. Install dependencies from the project root:
   ```powershell
   npm install
   ```
5. Create/apply the Prisma migration against the Supabase database:
   ```powershell
   npm run db:migrate --workspace server -- --name init
   ```
   For an already-created migration history, apply committed migrations with:
   ```powershell
   npm run db:deploy --workspace server
   ```
6. Seed explicitly labelled demo records (only if you want demo data):
   ```powershell
   npm run db:seed --workspace server
   ```
7. Start both applications:
   ```powershell
   npm run dev
   ```

Frontend: http://localhost:5173  
API health: http://localhost:4000/api/v1/health  
Admin: http://localhost:5173/admin/login

## Useful commands

- `npm run dev` — frontend and API development servers
- `npm run build` — production frontend build and backend syntax check
- `npm test` — automated tests
- `npm run db:migrate --workspace server -- --name <migration-name>` — create/apply a development migration
- `npm run db:deploy --workspace server` — apply committed migrations
- `npm run db:seed --workspace server` — insert demo data

## Supabase notes

- Supabase hosts the PostgreSQL database; the database schema is managed through Prisma migrations.
- The supplied publishable key is not a database password and cannot be used as `DATABASE_URL`.
- Never expose the database password or a Supabase secret/service-role key to the browser.
- Current application reads/writes go through the Express API, which applies validation, authentication, role checks and ownership checks before Prisma accesses PostgreSQL.
- The `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` values are preserved as requested for the Supabase project/client integration boundary. The current API's Prisma connection is configured separately through `DATABASE_URL`.
- Before production, use a persistent session store (already configured against PostgreSQL), HTTPS, strong secrets, database backups, restricted database access and tested migrations.

## Integrations still awaiting client credentials

Transactional email and media object storage remain disabled until their provider details are supplied. Do not put private credentials in the frontend. Payment, delivery and supplier workflows remain disabled until the business model and legal requirements are confirmed.

See `ARCHITECTURE.md`, `PROJECT_STATUS.md` and `CLIENT_INPUTS.md`.

## Presentation quick start

- `npm install` then `npm run dev`. The site opens at http://localhost:5173.
- If the API or database is not running, the public pages fall back to built-in demo content (listings, breeds, FAQs, articles) so the site still presents. Sign in, sign up, saving pets and enquiries need the API and database.
- Brand name and contact details live in `client/src/lib/brand.js`.
- Icons are Font Awesome Free (`@fortawesome/fontawesome-free`); there are no emojis.
- `npm run db:seed --workspace server` loads 9 demo listings, 12 breeds, FAQs and articles.

## Payments, reviews and Google sign-in

- **Checkout** (`/checkout/:slug`): reserve with a deposit (10%, min £50) or pay in full, by card or Bitcoin. It runs in **demo mode**: no money moves and card details are never sent. For live payments connect Stripe (card) and BTCPay Server or Coinbase Commerce (Bitcoin), and confirm orders from their webhooks instead of `/orders/:id/confirm`. Set `PAYMENTS_MODE=live` to disable the demo confirm route.
- **Reviews**: star ratings on every listing and on the home page. Until real reviews exist, sample reviews are shown and labelled.
- **Google sign-in**: create an OAuth Web client in Google Cloud Console, add `http://localhost:5173` as an authorised JavaScript origin, then put the ID in `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`.
- The database schema gained `orders` and `reviews` tables. Run `npm install` and `npm run db:migrate --workspace server` again.

## Countries

Supported markets are listed in `client/src/lib/countries.js` (UK, Ireland, USA, Canada, Australia, Germany, UAE, South Africa). Each listing has its own `country` and `currency`; checkout shows prices in the listing's currency and validates postcodes for the buyer's country. Re-run the migration and seed after pulling this change (listings gained a `country` column).

## Testing

A browser test (Playwright) covered every public page, signup, card checkout, Bitcoin checkout, order history and layout at 375/820/1440/1920px against a mock API. The real API and PostgreSQL still need your first-run check.

## Admin console

Sign in at `/admin/login` with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` (created by the seed). Admins see everything; staff cannot see Users.

- **Live updates:** a Server-Sent Events stream (`GET /api/v1/admin/stream`) pushes new orders, payments, enquiries, seller applications, sign-ups, reviews and login activity to the dashboard instantly. If a proxy blocks it, the page refreshes every 45 seconds.
- **Bell:** unread badge, dropdown with the latest items, mark as read, and a full Notifications page.
- **Login activity:** every sign-in, sign-up and failed attempt (with IP and device). Five failed attempts for one email in 15 minutes raises a security notification. Admin and staff sign-ins are also notified.
- **Resend email:** set `RESEND_API_KEY`, `RESEND_FROM` and `ADMIN_NOTIFY_EMAIL` in `.env`. Customers get a welcome email, enquiry confirmation and payment receipt; you get alerts for enquiries, seller applications and payments; replies to enquiries are sent from the Enquiries page. Settings has a "send test email" button. Without a verified domain Resend only delivers to your own Resend account email. With no key set, emails are skipped and everything else still works.
- **Run the migration again** (new `notifications` and `login_events` tables): `npm run db:migrate --workspace server`.

## French Bulldog listings, breeder and pet page

- Photos live in `client/public/pets/`. The seed creates **Taco** and **Mochi** (French Bulldogs, Florida, USD) with those photos. **All details on them are sample data**: names, gender, dates, parents, health and registration notes must be replaced with the breeder's real facts before going live.
- Extra listing fields are stored in the listing's `attributes` JSON (no migration needed): `born`, `adultWeight`, `goHome`, `freeDelivery`, `deposit`, `color`, `includes[]`, `parents[]`, `delivery[]`, `sellerName`, `sellerLocation`, `sellerFacebook`, `sellerAbout`.
- `deposit` sets the "Reserve for $X" amount; without it the deposit is 10% (rounded up, minimum 50).
- Breed landing page: `/breeds/french-bulldog`. Featured breeder band on the home page links to the breeder's Facebook page.
- Re-seed after pulling: `npm run db:seed --workspace server`.

## Pet page sections (modelled on the reference video)

Gallery, rating, delivery and go-home date, description with show more, info chips, Included box, "Raised with care" story, Meet the family (parents and siblings), Essentials, Support beyond adoption, Getting home, sticky mobile bar and chat button. Section content is driven by each listing's `attributes` (see above); sections hide themselves when the data is missing. Compact two-column cards are used on phones for the breed page and siblings.

## WhatsApp and social links

- Set `VITE_WHATSAPP_NUMBER` (international format, digits only, e.g. `447700900123`) in the root `.env`. It powers the floating WhatsApp button (bottom right), the "Chat on WhatsApp" button on each pet page, the Contact page and the footer. Without a number, WhatsApp opens its contact picker with the message pre-filled.
- Facebook and other footer icons come from `VITE_FACEBOOK_URL`, `VITE_INSTAGRAM_URL`, `VITE_YOUTUBE_URL`, `VITE_X_URL`. Blank ones are hidden.
- The client now reads the single `.env` in the project root (`envDir: '..'` in `client/vite.config.js`), so all `VITE_` settings go there. **Restart `npm run dev` after editing `.env`.**

## Adding pets for sale (admin)

Admin > Listings > **Add a pet for sale** is a six-step form: photos, the pet, price and delivery, seller and contact links, parents, publish. Edit reopens the same form.

- **Photos:** **Choose from gallery** or **Take a photo** (phone camera on mobile; webcam preview on a computer, which needs https or localhost). Every photo opens in an editor: crop (4:3 card, square, portrait, wide, original), zoom, rotate, straighten. Phone photos are shrunk automatically. Arrange them (make main, move earlier/later, remove, re-edit); the first is the main photo. Up to 8 photos. If none is chosen, an image with the pet's name and breed is generated automatically and is replaced as soon as real photos are added. Files are checked by their contents, not just their name.
- **Where photos are stored:** `server/uploads/`, served at `/uploads/...`. That folder is lost on hosts with a temporary disk, so for production move uploads to object storage (e.g. Supabase Storage) or mount a persistent volume.
- **Facebook link:** must be a facebook.com address. Tracking parameters such as `?mibextid=` and `fbclid` are removed automatically because they can cause odd redirects. Best practice: open the page in your browser and paste the address-bar URL (e.g. `https://www.facebook.com/yourpage`) into the Facebook field.
- **WhatsApp number (optional, per listing):** country code first, digits only. The pet page's WhatsApp button uses it; otherwise it uses `VITE_WHATSAPP_NUMBER`.

## Analytics

Admin > Analytics shows visitors, page views, pet page views, WhatsApp/Facebook/reserve clicks, top pages and pets, referrers, devices, browsers, a visit-to-order funnel and "online now". It is first-party and cookie-free: the browser sends a small event to `POST /api/v1/analytics/collect`; a visitor is a daily-rotating hash (no IP stored); bots, admin pages and Do-Not-Track browsers are ignored; events older than 180 days are purged. Run `npm run db:migrate --workspace server` after pulling (new `analytics_events` table). Run `npm install` too (new dependency: `multer`).

## Running Facebook (Meta) ads

1. In Meta **Events Manager** create a Pixel. Put its ID in the root `.env` as `VITE_META_PIXEL_ID=...` and restart `npm run dev` (or rebuild).
2. The Pixel only loads after a visitor clicks **Accept all** in the cookie banner (and never with Do Not Track). "Essential only" loads nothing from Meta. Visitors can change their choice from **Cookie settings** in the footer.
3. Events sent: `PageView`, `ViewContent` (pet page), `Search`, `AddToWishlist`, `Contact` (WhatsApp click), `Lead` (enquiry, chat, contact, seller application), `CompleteRegistration`, `InitiateCheckout`, and `Purchase`. **`Purchase` is only sent for real (non-demo) orders**, so test payments never pollute your ad data.
4. **Server events (optional, recommended):** add `META_CAPI_TOKEN` (Events Manager > Settings > Conversions API). Leads and real purchases are then also sent from the server with hashed email/phone and the same `event_id` as the browser event, so Meta counts them once. Only sent when the visitor accepted marketing cookies. While testing, set `META_TEST_EVENT_CODE`.
5. **Tracked links:** Admin > Settings > Facebook ads builds links like `.../breeds/french-bulldog?utm_source=facebook&utm_medium=paid_social&utm_campaign=...`. You can instead paste the dynamic parameter string once into each ad's *URL parameters* field. Visits, clicks, enquiries and orders per campaign show in Admin > Analytics > Ad campaigns, and each enquiry shows its campaign.
6. Run `npm install` and `npm run db:migrate --workspace server` (new columns for campaign attribution).
7. **Check Meta's rules first:** Meta restricts advertising and selling of live animals. Review the Advertising Standards and Commerce Policies before spending; consider promoting guides, rehoming or the journal if pet-sale ads are rejected.

## First run, admin login and settings

1. Keep a single `.env` in the **project root** (copy `.env.example`). The website, the API and the database commands all read it now, wherever they are started from. Put your real `DATABASE_URL` in it.
2. `npm install`, then `npm run db:migrate`, then `npm run db:seed`. The seed creates the admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD` (it updates the password if the account already exists). Any older admin account stays until you change its role in Admin > Users.
3. `npm run dev`, then sign in at `/admin/login`.
4. **Admin > Settings > Website and ads settings** is where you enter, with no file editing and no restart: WhatsApp number, phone, contact email, Facebook / Instagram / YouTube / X links, the **Meta Pixel ID**, the optional **Conversions API token** and a test event code. Values saved there override `.env`. The token is stored on the server and never sent to the browser.
5. After the first login, change the admin password to something long and unique, and remove `ADMIN_PASSWORD` from `.env`.

## Photos and publishing

New pets default to **Show on the website = on**, so they appear on the home page and the Pets page the moment you press **Save and publish** (newest first). Switch it off to keep a draft. Re-opening a pet with **Edit** lets you add, remove, re-crop and re-order photos; changes apply when you save. Photo order is stored via `PUT /api/v1/admin/listings/:id/media/order`.


## Production deployment (Netlify frontend + hosted API)

This repository is a two-part application. Netlify hosts the Vite/React frontend; the Express API must run as a persistent Node web service (the included `render.yaml` prepares a Render service). PostgreSQL remains on Supabase. Do not try to deploy the Express API as static Netlify files.

### Netlify
1. Import this repository into Netlify. The included `netlify.toml` sets the base directory to `client`, runs `npm run build`, publishes `client/dist`, and provides SPA routing.
2. Set `VITE_API_URL` to `https://YOUR-API-HOST/api/v1` (no trailing slash).
3. Set `VITE_GOOGLE_CLIENT_ID` to the Google OAuth Web Client ID.
4. Set `VITE_CONTACT_EMAIL=tatosfrenchiesfloridabestfrenc@gmail.com`.
5. Optional AdSense: after Google approves the site and provides an ad unit, set `VITE_GOOGLE_ADSENSE_CLIENT_ID` to the approved `ca-pub-...` publisher ID and `VITE_GOOGLE_ADSENSE_SLOT_HOME` to the numeric Home-page ad slot ID. Rebuild after changing environment variables. The ad placement stays hidden until both values are valid.

### API host (Render)
1. Create a Web Service from this repository and use `render.yaml`, or create a Node service with root directory `server`, build command `npm install && npx prisma generate`, and start command `npm start`.
2. Set `DATABASE_URL` to the Supabase PostgreSQL connection string; `NODE_ENV=production`; `CLIENT_URL` to the exact Netlify URL; `ALLOWED_ORIGINS` to comma-separated production and preview origins you actually use; and a strong random `SESSION_SECRET`.
3. Set `GOOGLE_CLIENT_ID` to the same Google Web Client ID used by Netlify.
4. Set `RESEND_API_KEY` to your Resend API key; set `RESEND_FROM` to a sender on a domain verified in Resend (for example `Pawvilla <noreply@your-verified-domain.com>`); set `ADMIN_NOTIFY_EMAIL=tatosfrenchiesfloridabestfrenc@gmail.com`.
5. Set `ADMIN_EMAIL=tatosfrenchiesfloridabestfrenc@gmail.com` and a strong `ADMIN_PASSWORD`, then run `npm run db:deploy` and `npm run db:seed` from the server workspace/host console as appropriate. Do not use `password` in production.
6. Persistent media storage is required for uploaded pet photos; the current local `server/uploads` directory may be ephemeral on some hosts. Configure object storage before relying on admin uploads.

### Google sign-in setup
In Google Cloud Console create an OAuth Client ID of type **Web application**. Add the exact deployed Netlify URL (and `http://localhost:5173` for local testing) under **Authorized JavaScript origins**. Copy the same Client ID into Netlify `VITE_GOOGLE_CLIENT_ID` and the API host `GOOGLE_CLIENT_ID`. No client secret is used by this ID-token flow. Redeploy/rebuild the frontend and restart the API after setting variables.

### Resend setup
Create a Resend account, add and verify a sending domain, configure its DNS records, then create an API key. Add the API key only to the backend host as `RESEND_API_KEY`; never put it in a `VITE_` variable or frontend code. Set `RESEND_FROM` to an address on the verified domain. Set `ADMIN_NOTIFY_EMAIL` to `tatosfrenchiesfloridabestfrenc@gmail.com`. Until the domain is verified, delivery may be restricted by Resend.

### Google AdSense setup
AdSense is separate from Meta Pixel. Apply for AdSense and add/verify the deployed website in the AdSense account. After approval, set `VITE_GOOGLE_ADSENSE_CLIENT_ID` to the publisher ID shown by AdSense (format `ca-pub-...`), then create an Ad unit and set `VITE_GOOGLE_ADSENSE_SLOT_HOME` to its slot ID, and rebuild. Update `client/public/ads.txt` with the exact seller line AdSense supplies, typically `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`. Do not publish the placeholder as a real publisher declaration. Ad approval and ad serving cannot be activated without the account's real publisher ID and approval.

### Cookie/session note
The production API uses secure cross-site cookies (`SameSite=None; Secure`) and credentialed CORS. Use HTTPS for both Netlify and the API. Configure only trusted frontend origins in `CLIENT_URL` / `ALLOWED_ORIGINS`.

## Netlify deployment (frontend + API)

This repository now includes a Netlify Function adapter at `netlify/functions/api.mjs` and an `/api/*` rewrite. The React site and Express API are served from the same Netlify site; the API rewrite is deliberately listed before the single-page-app fallback. The API still uses PostgreSQL through Prisma, so the database is external and must be a reachable Supabase PostgreSQL database.

### Netlify build settings

- Base directory: repository root
- Build command: `npm install --no-audit --no-fund && npm run build --workspace client`
- Publish directory: `client/dist`
- Functions directory: `netlify/functions`
- Node version: 20

### Required Netlify environment variables

Set these in Site configuration → Environment variables. Do not commit secret values or paste them into public chat.

- `NODE_ENV=production`
- `VITE_API_URL=/api/v1`
- `DATABASE_URL` = Supabase PostgreSQL connection string (use the recommended session pooler for server-side connections)
- `SESSION_SECRET` = a newly generated random secret of at least 32 characters
- `CLIENT_URL` = exact deployed Netlify origin, e.g. `https://your-site.netlify.app`
- `ALLOWED_ORIGINS` = any additional exact origins, comma-separated
- `ADMIN_EMAIL` and `ADMIN_NOTIFY_EMAIL` = the business admin email
- `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` = the same Google OAuth Web client ID
- `RESEND_API_KEY` and `RESEND_FROM` = Resend API key and a sender on a domain verified in Resend
- `BUSINESS_NOTIFICATION_EMAIL` = destination for business notifications
- `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY` = public Supabase Storage bucket and private server-side key for persistent listing photos
- `VITE_GOOGLE_ADSENSE_CLIENT_ID` = only after AdSense approval; use the exact `ca-pub-...` publisher ID

After setting the variables, deploy and run the Prisma production migrations against Supabase using `npm run db:deploy --workspace server` from a trusted local environment with the production `DATABASE_URL`. Do not run development migrations against the live database.

### Production limitations that still require account setup / additional work

- **Persistent listing image storage is integrated with Supabase Storage.** Create a public bucket (for example `pawvilla-media`) and set `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, and the private `SUPABASE_SERVICE_ROLE_KEY` in Netlify. Do not expose the service-role key in any `VITE_` or `NEXT_PUBLIC_` variable. Existing local `/uploads` storage remains for development; production uploads and deletes use the bucket. Keep each upload request below Netlify's function payload limit.
- **Database setup cannot be verified from this repository alone.** A valid Supabase connection, deployed schema migrations and seed/admin setup are required.
- **Google sign-in requires a configured OAuth Web client** with the exact Netlify origin added to Authorized JavaScript origins.
- **Email delivery requires a Resend API key and verified sender domain.** `onboarding@resend.dev` is for limited testing, not general customer delivery.
- **AdSense does not become active merely by adding its publisher ID.** Google must approve the site and the `ads.txt` file must contain the exact authorization line supplied by AdSense.
- The language selector uses Google's Website Translator to translate rendered content across routes, including dynamically rendered text. Machine translations can be imperfect and require a working Google translation script / browser access; this is not a reviewed human translation.

### Theme and language preferences

Light mode is the default. The header includes a theme toggle and English/French selector; preferences are stored in the visitor's browser. The translation service translates the complete rendered page rather than only the navigation labels.


## Redeploying this update (do these in order)

1. **Update the database first** (new tables for ads, photos stored in the database, profile photos): from the project root run `npm install` then `npm run db:deploy --workspace server` with your real `DATABASE_URL` in `.env`. Without this step the Ads page and photo uploads will show errors.
2. Put the lines from `env-additions.txt` into your `.env` (and in Netlify/Render environment settings), then run `npm run db:seed --workspace server` once to create the admin account.
3. Redeploy. Sign in at `/login` or `/admin/login`: admins now land on the dashboard. The first sign-in with the temporary password asks you to choose a new one.

## Ads (Admin > Ads)

Create image, video or text ads, choose where each shows, add a link, schedule dates and a priority, pause or resume, and watch views, clicks and click rate. Places: home page (under the trust bar and between sections), above the pets list, on every pet page, in the journal, and at the bottom of every public page. A place with no ad of yours falls back to Google AdSense if configured, otherwise it is hidden, so there is never a blank gap. Videos: paste a YouTube/Vimeo link, or upload a clip up to 4 MB.

## Photos and uploads

Photos are saved to Supabase Storage when it is configured and its public links work; otherwise they are saved safely in the database, so an upload can never be "saved but invisible". Generated images (when no photo is chosen) are drawn on demand and need no storage. `npm test --workspace server` runs 115 checks.

Known, accepted advisory: the Prisma command-line tool (dev time only) pulls in an `effect` package flagged by `npm audit`; fixing it needs Prisma 7, a major upgrade.
