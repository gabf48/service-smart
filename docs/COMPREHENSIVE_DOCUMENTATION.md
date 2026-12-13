# Service Smart - Comprehensive Technical Documentation

## Project Overview

**Service Smart** is a modern web application for a laptop/PC repair service based in Cluj-Napoca, Romania. It provides:

- **Public-facing website** with service information, contact, reviews, and pricing
- **Admin dashboard** for managing service clients, devices, components, offers, transactions, and history
- **Component search engine** ("Caută componente") aggregating prices from 6 Romanian e-commerce shops
- **User management** with per-user admin menu access control
- **SEO-optimized** with structured data (LocalBusiness, FAQPage JSON-LD)

---

## Tech Stack

### Core Framework
- **Next.js 16.1.6** (App Router, React 19.2.3)
- **TypeScript 5** with strict mode
- **Turbopack** disabled in production builds (`NEXT_DISABLE_TURBOPACK=1`)

### Backend & Database
- **Supabase** (PostgreSQL + Auth)
  - SSR with `@supabase/ssr` (cookies-based session management)
  - Row Level Security (RLS) policies
  - Service Role client for server-side admin operations
- **Database Schema** (see `supabase/schema.sql` + migrations):
  - `profiles` - users with `role` (admin/user) and `admin_menu_access` (JSONB)
  - `service_clients`, `service_devices`, `service_device_components`
  - `service_offers`, `service_transactions`, `service_photos`
  - `service_client_history`, `service_statuses`, `service_part_statuses`
  - `service_transaction_types`, `service_transaction_categories`
  - `service_component_types`, `service_schema_meta`
  - `contact_requests`, `posts`, `reviews`, `user_history`

### Testing
- **Playwright 1.58** for e2e testing
  - Auth setup with stored states (admin, user)
  - Serial test execution for service module
  - 17 sorting tests, admin access control tests, guest/user/admin tests

### Deployment & Infrastructure
- **VPS** (single server for staging + production)
- **PM2** for process management (zero-downtime atomic deploys)
- **nginx** reverse proxy with `server_tokens off` (security hardening)
- **GitHub Actions** CI/CD pipelines:
  - Deploy Staging (push to `stg`)
  - Deploy Production (push to `main`)
  - CI Checks (typecheck, lint, unit tests, secret scan)
  - Site Diagnostics (weekly + manual)
  - Smoke tests on production

### SEO & Analytics
- **Google Analytics 4** (GTM)
- **Structured Data**: LocalBusiness (homepage), FAQPage (contact page)
- **Meta tags**: optimized titles (~65 chars), descriptions
- **Cookie consent** banner (custom implementation)

### Styling
- **Tailwind CSS 4** (PostCSS)
- Dark theme (space-bg, gray-950, etc.)
- Responsive: mobile-first, lg breakpoints for desktop

---

## Directory Structure

```
service-smart/
├── .github/workflows/          # 9 CI/CD workflows
├── app/                        # Next.js App Router
│   ├── api/                    # API Routes
│   │   ├── cauta-componente/   # Component search (admin-only)
│   │   ├── reviews/            # Reviews CRUD
│   │   ├── send-contact/       # Contact form submissions
│   │   └── admin/              # Admin utilities
│   ├── cauta-componente/       # Component search page (ProtectedRoute)
│   ├── service/                # Service management (ProtectedRoute)
│   ├── admin/users/            # User Management (ProtectedRoute)
│   ├── home/                   # Public homepage
│   ├── contact/                # Contact page + FAQ schema
│   ├── reviews/                # Public reviews
│   ├── login/                  # Auth pages
│   ├── pricing/, posts/, etc.  # Other public pages
│   ├── context/                # AuthContext, authService
│   ├── layout.tsx              # Root layout + providers
│   └── globals.css             # Global styles
├── components/                 # React components
│   ├── header/                 # DesktopNav, MobileNav, PhoneBadge
│   ├── service/                # ClientList, ClientDetail, modals
│   ├── admin-review-notifier/  # Admin notifications
│   ├── ProtectedRoute.tsx      # Route-level access control
│   ├── LayoutShell.tsx         # App shell (header/main/footer)
│   ├── Header.tsx, Footer.tsx
│   └── CookieBanner.tsx, CookieSettings.tsx
├── lib/
│   ├── cauta-componente/       # Component search engine
│   │   ├── adapters.ts         # 6 shop parsers + searchAllShops()
│   │   ├── shops.ts            # Shop definitions + search URLs
│   │   ├── relevance.ts        # Result filtering/classification
│   │   └── *.test.ts           # Unit tests
│   ├── service/                # Service module (12 files)
│   │   ├── types.ts            # 600+ lines of TypeScript types
│   │   ├── client.ts           # Main entry point (re-exports)
│   │   ├── client-queries.ts   # listClients, getClientDetail
│   │   ├── client-mutations.ts # create/update/delete
│   │   ├── device.ts, offer.ts, transaction.ts, photo.ts
│   │   ├── history.ts, lookups.ts, transformers.ts, utils.ts
│   │   └── supabase.ts         # Service-role client
│   ├── supabase.ts             # Browser Supabase client
│   ├── cookie-consent.ts       # Cookie consent context
│   └── service/types.ts        # Shared types
├── supabase/
│   ├── schema.sql              # Full schema dump
│   └── migrations/             # Migration files
├── scripts/
│   └── diagnostics.ts          # Site health checks (Playwright)
├── tests/e2e/                  # Playwright tests
│   ├── service/                # Service sorting, CRUD tests
│   ├── auth/                   # Login, registration tests
│   ├── cauta-componente/       # Component search tests
│   ├── seo/                    # Meta tags, structured data tests
│   └── setup/                  # Auth fixtures, helpers
├── middleware.ts               # Supabase SSR + www/https redirect
├── next.config.ts              # Next.js config (minimal)
├── package.json
├── nginx.conf                  # Server config (server_tokens off)
└── README.md
```

---

## Key Features & Implementation Details

### 1. Authentication & Authorization

#### Auth Flow
- **SSR with Supabase**: `middleware.ts` creates server client, refreshes session
- **Client-side context**: `AuthProvider` in `app/context/AuthContext.tsx`
  - Loads `user`, `role` (admin/user), `adminMenuAccess` (JSONB)
  - `getAdminMenuAccess()` in `authService.ts` handles:
    - Object format: `{ service: true, "cauta-componente": true }`
    - Legacy array format: `["service", "cauta-componente"]`
    - Mixed format: `{ 0: "service", 1: "cauta-componente", service: true }`
    - Backwards compatibility: admins with empty access get all permissions

#### Protected Routes
- **`ProtectedRoute` component** (`components/ProtectedRoute.tsx`):
  - `role?: "admin" | "user"` - redirects non-matching roles
  - `adminMenuKey?: "service" | "cauta-componente" | "admin-users"` - per-feature access
  - Checks `adminMenuAccess[adminMenuKey] === true` for admins
  - Redirects to `/service` (admin dashboard) if no access

#### Admin Menu Access Control (3 Features)
| Feature | Route | Admin Menu Key |
|---------|-------|----------------|
| Service Management | `/service` | `service` |
| Component Search | `/cauta-componente` | `cauta-componente` |
| User Management | `/admin/users` | `admin-users` |

#### Header Dropdown (Desktop + Mobile)
- **DesktopNav**: CSS-only hover dropdown (`admin-dropdown:hover > div`)
- **MobileNav**: Click-to-toggle with `useState`
- Both filter `ADMIN_MENU_ITEMS` by `adminMenuAccess[item.key] === true`
- Left-aligned (`left-0 top-full`), 15s timeout for shop adapters

### 2. Service Management Module (`/service`)

#### Data Model
```
Client (service_clients)
  └── Devices (service_devices) - multiple per client
        ├── Components (service_device_components) - typed JSONB per component type
        ├── Offers (service_offers) - parts sourcing with prices/links
        ├── Transactions (service_transactions) - income/expense with categories
        ├── Photos (service_photos) - Supabase Storage
        └── Status (service_statuses) - per-device status
```

#### Key Features
- **Client List** with 9 sortable columns:
  - Client, Status, Telefon, Dispozitiv, Încasat, Cheltuit, Profit, Creat, Actualizat
- **Default sort**: `Actualizat desc` (most recently updated first)
- **Sort indicators**: ↑ (asc), ↓ (desc), ⇅ (neutral)
- **Expandable rows** for clients with multiple devices
- **Filters**: search, status dropdown, amount field (profit/income/expense), min/max
- **Totals cards**: Total Income (green), Total Expense (red), Total Profit (green/red)
- **CRUD modals**: Create/edit client, device, component, offer, transaction, photo
- **Status workflow**: Per-device status with color-coded badges
- **Financial tracking**: Per-device and aggregated profit/loss

#### Table Sorting Implementation
- **Client-side sorting** in `ClientList.tsx`:
  - `sortField` state (9 fields) + `sortDirection` (asc/desc)
  - `getSortValue()` extracts comparable values per field
  - `useMemo` for sorted array
  - Click handlers on `<th>` elements toggle direction
- **E2E tests**: 17 tests covering all columns, direction toggles, indicators, filters

### 3. Component Search ("Caută componente") - `/cauta-componente`

#### Architecture
- **API Route**: `app/api/cauta-componente/route.ts` (admin-only, 10-min cache)
- **Parallel fetching**: `searchAllShops()` runs all 6 adapters concurrently
- **Resilient parsers**: Multiple fallback selectors per shop
- **Relevance filtering**: `filterRelevantResults()` scores results against query
- **Fallback query**: Retries with shortened query if exact returns 0 results

#### 6 Romanian Shops
| Shop | ID | Search URL Pattern | Parser |
|------|-----|-------------------|--------|
| Media Galaxy | `mediagalaxy` | `https://www.mediagalaxy.ro/cauta/{query}` | `parseMediaGalaxy` |
| Hedonia | `hedonia` | `https://hedonia.ro/index.php?route=product/search&search={query}` | `parseHedonia` |
| OLX | `olx` | `https://www.olx.ro/oferte/q-{query}/` | `parseOlx` (uses `__PRERENDERED_STATE__`) |
| IT Direct | `itdirect` | `https://www.itdirect.ro/search/?q={query}` | `parseItDirect` |
| Accesorii-Laptop.ro | `accesorii-laptop` | `https://accesorii-laptop.ro/cauta/?q={query}` | `parseAccesoriiLaptop` |
| QwertyKey | `qwertykey` | `https://qwertykey.ro/search?q={query}` | `parseQwertyKey` (Shopify) |

#### Parser Resilience Features
- **Multiple card selectors** (try primary, fallback to generic)
- **Multiple title/price/link selectors** per shop
- **Error logging**: `logParserError()` with context
- **15s fetch timeout** (`FETCH_TIMEOUT_MS`)
- **Bot protection detection** (Cloudflare)
- **Unavailable product filtering**: Romanian phrases ("stoc epuizat", "indisponibil")
- **Image extraction**: `srcset` fallback, lazy-load handling

#### UI Features
- **Shop filter chips** (show count/status, click to filter)
- **Price range inputs** (min/max)
- **Sort dropdown**: Relevance, Price ↑, Price ↓
- **Results table**: Image, Title (highlighted), Shop, Category badge, Price
- **Loading spinner** with "Se caută componente în magazine…"
- **Error handling**: Per-shop "indisponibil" status, never breaks whole search

### 4. User Management - `/admin/users`

#### Features
- **Table** with: User, Email, Role, Status (Active/Inactive), Admin Menu Access, Actions
- **Inline edit modal** with:
  - Email, Role (user/admin), Status (Active/Inactive)
  - **Admin Menu Access checkboxes** (3 features with icons)
- **Real-time updates**: Save → refetch → close modal
- **Delete user** (Supabase Auth admin API)
- **ProtectedRoute** with `adminMenuKey="admin-users"`

#### Data Flow
- Fetches `profiles` with `admin_menu_access` JSONB
- Toggles build new JSONB object: `{ ...currentAccess, [key]: !currentAccess[key] }`
- Updates via Supabase `profiles` table (service role not needed for this)

### 5. SEO Implementation

#### Meta Tags
- **Homepage** (`app/home/page.tsx`):
  - Title: `"Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat"` (~65 chars)
  - Description: Keyword-rich, ~155 chars
- **Template**: `"%s | Service Smart"` (adds brand to page titles)
- **All pages**: `metadataBase: https://service-smart.ro`

#### Structured Data (JSON-LD)
- **LocalBusinessSchema** (`app/home/_components/LocalBusinessSchema.tsx`):
  - Name, description, URL, phone, email, address (Str. Borhanciului 84A, Cluj-Napoca)
  - Geo coordinates, opening hours (Mon-Fri 9-18, Sat 10-14)
  - Price range, currencies, payment methods, area served, Google Maps link
- **FAQPageSchema** (`app/contact/ContactFAQSchema.tsx`):
  - 6 Q&A pairs covering repair time, remote support, unrepairable devices, pricing, desktop repair, pickup/delivery
- Both injected via `<script type="application/ld+json">` in page components

#### Revalidation
- Homepage: `export const revalidate = 3600` (hourly for testimonials)
- Other pages: static or on-demand

### 6. Deployment Pipeline

#### Zero-Downtime Atomic Deploys
```
1. Clone repo to isolated build dir: /app_build_<timestamp>
2. Copy .env/.env.local from current app
3. npm ci (clean install)
4. npm run build:versioned (NEXT_PUBLIC_APP_VERSION=git sha)
5. Verify .next + node_modules exist
6. Atomic swap:
   mv /app /app_backup_<timestamp>
   mv /app_build_<timestamp> /app
7. PM2 hard restart: pm2 restart <app> --update-env
8. Health checks:
   - curl /home (30 retries, 2s interval)
   - Verify all JS chunks referenced by /home, /login, /service return 200
9. Rollback on failure: swap back backup, restart PM2
10. nginx www→non-www redirect config (non-blocking)
11. Cleanup backup dir
```

#### Environments
- **Staging**: `stg.service-smart.ro` (branch `stg`, workflow `1-deploy-staging.yml`)
- **Production**: `service-smart.ro` (branch `main`, workflow `5-deploy-production.yml`)
- **Shared VPS**: Concurrency group `vps-deploy` serializes builds

#### GitHub Actions Workflows
| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `1-deploy-staging.yml` | Push to `stg` / manual | Deploy to staging |
| `2-test-staging.yml` | After staging deploy | Playwright tests on staging |
| `3-run-migrations-production.yml` | Manual | Run Supabase migrations on prod |
| `4-promote-to-production.yml` | Manual | Promote staging→production |
| `5-deploy-production.yml` | Push to `main` / manual | Deploy to production + smoke tests |
| `6-ci-checks.yml` | Push to stg/main / PR | Typecheck, lint, unit tests, secret scan |
| `7-site-diagnostics.yml` | Manual / weekly (Mon 06:00) | Health check: routes, H1, images, shop adapters |
| `8-vps-cleanup.yml` | Manual | Clean old build dirs |
| `9-temp-prod-admin-check.yml` | Manual | Verify admin access on prod |

### 7. Security

#### Headers & Config
- **nginx**: `server_tokens off` (hides version)
- **Middleware**: Canonical domain (www→non-www, 301), HTTPS enforcement (non-local)
- **CSP-ready**: No inline scripts except JSON-LD + GA (could be hardened)

#### Auth Security
- **Supabase SSR**: HttpOnly cookies, automatic refresh
- **Admin routes**: Double-check (middleware + ProtectedRoute component)
- **API routes**: `assertAdmin()` verifies role=admin via Supabase
- **Secret scanning**: CI job greps for Supabase keys, JWTs, AWS keys, private keys

#### Data Access
- **RLS policies** on all tables (see `schema.sql`)
- **Service role** only for server-side admin operations (client.ts)
- **No direct DB access** from client (all via Supabase client)

### 8. Testing Strategy

#### E2E Tests (Playwright)
- **Auth setup**: `auth.setup.ts` → stored states (admin, user)
- **Service sorting**: 17 tests (`service.sorting.spec.ts`)
  - All 9 columns, asc/desc, toggles, indicators, filter combos
- **Admin access control**: Verify menu visibility per `admin_menu_access`
- **Component search**: Query, filters, sort, shop status
- **SEO**: Meta tags, structured data presence
- **Guest/User/Admin** test tags (`@guest`, `@user`, `@admin`, `@smoke`, `@regression`)

#### Unit Tests
- **Vitest/tsx**: `lib/cauta-componente/adapters.test.ts`, `search.test.ts`
- **CI**: `npx tsx --test` in `6-ci-checks.yml`

#### Diagnostics Script
- **`scripts/diagnostics.ts`**: Playwright-based health check
- Checks: HTTP status, H1 count/uniqueness, image reachability, shop adapter health
- Runs weekly + manual, reports to GitHub Step Summary
- **Fatal**: Unreachable site, missing/duplicate H1, HTTP ≥400
- **Warning**: Broken images, shop adapter errors (3 shops down = warning)

---

## Database Schema Reference

### Core Tables

#### `profiles`
```sql
id UUID PK REFERENCES auth.users(id)
email TEXT NOT NULL
role TEXT NOT NULL DEFAULT 'user'  -- 'admin' | 'user'
admin_menu_access JSONB DEFAULT '{}'  -- {service: true, "cauta-componente": true, "admin-users": true}
is_active BOOLEAN DEFAULT true
created_at TIMESTAMPTZ
```
- **Index**: GIN on `admin_menu_access`

#### `service_clients`
```sql
id UUID PK
name TEXT NOT NULL
phone TEXT NOT NULL
email TEXT
address TEXT
problem TEXT
notes TEXT
status_id UUID REFERENCES service_statuses(id)
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### `service_devices`
```sql
id UUID PK
client_id UUID REFERENCES service_clients(id)
model TEXT NOT NULL
mtm TEXT
mfg_yr TEXT
service_tag TEXT
express_service_code TEXT
serial_number TEXT
notes TEXT
status_id UUID REFERENCES service_statuses(id)
created_at TIMESTAMPTZ
```

#### `service_device_components`
```sql
id UUID PK
device_id UUID REFERENCES service_devices(id)
component_type_key TEXT NOT NULL  -- cpu, ram, storage, gpu, display, battery, ports, os, chassis, keyboard, other
component_data JSONB NOT NULL  -- typed per component_type_key
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### `service_offers`
```sql
id UUID PK
device_id UUID REFERENCES service_devices(id)
client_id UUID REFERENCES service_clients(id)
product_name TEXT NOT NULL
price TEXT
store TEXT
link TEXT
image_url TEXT
category TEXT
part_number TEXT
quantity INT DEFAULT 1
notes TEXT
status_id UUID REFERENCES service_part_statuses(id)
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### `service_transactions`
```sql
id UUID PK
client_id UUID REFERENCES service_clients(id)
device_id UUID REFERENCES service_devices(id)
type_id UUID REFERENCES service_transaction_types(id)  -- 'Încasare' | 'Cheltuială'
amount NUMERIC NOT NULL
category_id UUID REFERENCES service_transaction_categories(id)
description TEXT
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### Lookup Tables
- `service_statuses` (device statuses: "Așteaptă piese", "În lucru", "Finalizat", etc.)
- `service_part_statuses` (offer statuses: "Comandat", "Primit", "Montat", etc.)
- `service_transaction_types` (Încasare, Cheltuială)
- `service_transaction_categories` (Piese, Muncă, Curier, Altele)
- `service_component_types` (10 types with icons, sort_order)

---

## Development Workflow

### Local Development
```bash
# Install
npm ci

# Dev server (Turbopack enabled by default)
npm run dev

# Dev with version info
npm run dev:versioned

# Build (production-like, Turbopack disabled)
npm run build:versioned

# Typecheck
npx tsc --noEmit

# Lint
npm run lint

# Unit tests
npx tsx --test lib/cauta-componente/adapters.test.ts lib/cauta-componente/search.test.ts

# E2E tests
npm run test:e2e          # All
npm run test:e2e:smoke    # @smoke only
npm run test:e2e:admin    # @admin only
npm run test:e2e:ui       # Playwright UI mode
npm run test:e2e:debug    # Debug mode
```

### Database
```bash
# Push migrations to linked Supabase project
npm run db:push
# Or: supabase db push
```

### Deployment
```bash
# Deploy to staging: push to stg branch
git push origin stg

# Deploy to production: push to main branch
git push origin main

# Manual deploy via GitHub Actions UI: workflow_dispatch
```

### Adding a New Shop Adapter
1. Add entry to `lib/cauta-componente/shops.ts` (`ADAPTER_SHOPS` array)
2. Create parser function in `lib/cauta-componente/adapters.ts`:
   - Follow existing pattern: multiple selectors, error logging, `pushResult()`
   - Export and add to `PARSERS` object
3. Add unit tests in `adapters.test.ts`
4. Run diagnostics to verify: `npx tsx scripts/diagnostics.ts --env=staging`

### Adding a New Admin Menu Feature
1. Add key to `AdminMenuAccess` interface in `authService.ts`
2. Add to `ADMIN_MENU_ITEMS` in `DesktopNav.tsx` + `MobileNav.tsx`
3. Add to `ADMIN_MENU_OPTIONS` in `app/admin/users/page.tsx`
4. Create page wrapped in `<ProtectedRoute adminMenuKey="new-feature">`
5. Run migration to add column (or use existing JSONB)

---

## Environment Variables

### Required (`.env.local` / GitHub Secrets)
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # Server-only, for admin APIs

# App
NEXT_PUBLIC_APP_VERSION=git-sha  # Set at build time
NEXT_PUBLIC_GIT_SHA=full-sha
NEXT_PUBLIC_BUILD_DATE=ISO-date

# Email (Resend)
RESEND_API_KEY=re_...

# Google Analytics
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

### Playwright (GitHub Secrets)
```env
PLAYWRIGHT_BASE_URL_PRODUCTION=https://service-smart.ro
PLAYWRIGHT_BASE_URL_STAGING=https://stg.service-smart.ro
PLAYWRIGHT_ADMIN_EMAIL=admin@...
PLAYWRIGHT_ADMIN_PASSWORD=...
PLAYWRIGHT_USER_EMAIL=user@...
PLAYWRIGHT_USER_PASSWORD=...
PLAYWRIGHT_SUPABASE_URL_PRODUCTION=...
PLAYWRIGHT_SUPABASE_SERVICE_ROLE_KEY_PRODUCTION=...
```

### SSH Deploy (GitHub Secrets)
```env
STG_SSH_HOST, STG_SSH_USER, STG_SSH_KEY, STG_APP_DIR, STG_PM2_APP_NAME
PROD_SSH_HOST, PROD_SSH_USER, PROD_SSH_KEY, PROD_APP_DIR, PROD_PM2_APP_NAME
```

---

## Known Issues & Technical Debt

1. **Legacy lint errors**: `eslint app components tests/e2e` has pre-existing errors (reported but not failing CI)
2. **Turbopack disabled**: Build uses `NEXT_DISABLE_TURBOPACK=1` due to compatibility
3. **Shop adapter flakiness**: 3 shops (Media Galaxy, IT Direct, Accesorii-Laptop) occasionally fail - mitigated with fallback selectors + retry
4. **Playwright auth flakiness**: Runs with `--workers=1` for stability
5. **No CSP headers**: Could add Content Security Policy
6. **Cookie consent**: Custom implementation, not using standard library
7. **Bundle analysis**: No regular bundle size monitoring

---

## Maintenance Checklist

### Weekly (Automated via Diagnostics)
- [ ] Site reachability (prod + staging)
- [ ] H1 validation on all public routes
- [ ] Image accessibility
- [ ] Shop adapter health (6 shops)

### Per Deploy
- [ ] CI checks pass (typecheck, lint, unit tests, secrets)
- [ ] Staging deploy + smoke tests
- [ ] Production deploy + smoke tests
- [ ] Chunk verification (no 404s on route chunks)

### Monthly
- [ ] Review Supabase usage (DB size, API calls, auth users)
- [ ] Check Playwright test stability
- [ ] Update dependencies (`npm outdated`)
- [ ] Review nginx access logs for anomalies

---

## Useful Commands

```bash
# View PM2 processes on VPS
pm2 list
pm2 logs service-smart
pm2 describe service-smart

# Check nginx config
sudo nginx -t
sudo systemctl reload nginx

# Supabase CLI
supabase status
supabase db diff
supabase migration list

# GitHub Actions
gh workflow run 1-deploy-staging.yml -f ref=stg
gh workflow run 5-deploy-production.yml -f ref=main
gh workflow run 7-site-diagnostics.yml -f environment=both

# Diagnostics locally
DIAG_STAGING_URL=https://stg.service-smart.ro npx tsx scripts/diagnostics.ts --env=staging
```

---

## Appendix: File Reference

### Critical Files
| File | Purpose |
|------|---------|
| `middleware.ts` | SSR auth, canonical domain, HTTPS redirect |
| `app/context/authService.ts` | Admin menu access parsing (handles 3 formats) |
| `components/ProtectedRoute.tsx` | Route-level access control |
| `components/header/DesktopNav.tsx` | Admin dropdown (desktop) |
| `components/header/MobileNav.tsx` | Admin dropdown (mobile) |
| `app/service/page.tsx` | Service page + ProtectedRoute |
| `components/service/ClientList.tsx` | Sortable table (9 columns) |
| `app/cauta-componente/page.tsx` | Component search page |
| `lib/cauta-componente/adapters.ts` | 6 shop parsers + searchAllShops() |
| `lib/cauta-componente/shops.ts` | Shop definitions |
| `app/api/cauta-componente/route.ts` | Search API (admin, cached) |
| `app/admin/users/page.tsx` | User management + permission UI |
| `app/home/_components/LocalBusinessSchema.tsx` | LocalBusiness JSON-LD |
| `app/contact/ContactFAQSchema.tsx` | FAQPage JSON-LD |
| `.github/workflows/*.yml` | 9 CI/CD workflows |
| `scripts/diagnostics.ts` | Automated health checks |
| `nginx.conf` | `server_tokens off` |

---

*Documentation generated December 2026. For questions, refer to the codebase or GitHub Actions logs.*