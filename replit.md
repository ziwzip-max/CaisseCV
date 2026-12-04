# Registre de Caisse

## Overview
A full-stack French web application for managing a stationery and office services shop's cash register. Built with React + Express + PostgreSQL.

## Tech Stack
- **Frontend**: React 18 + TypeScript, Tailwind CSS, Shadcn UI components
- **Backend**: Express.js with express-session, bcrypt password hashing
- **Database**: PostgreSQL with Drizzle ORM, connect-pg-simple session store
- **Real-time**: WebSocket (ws) for live data sync across clients
- **Exports**: Client-side CSV and Print-to-PDF
- **Security**: bcrypt, express-rate-limit, Zod input validation

## Project Structure
- `client/src/App.tsx` - Main app with auth routing and WebSocket hook
- `client/src/lib/auth.tsx` - Auth context provider
- `client/src/lib/csv-parser.ts` - Robust CSV parser with quoted field support
- `client/src/pages/login.tsx` - Animated login page with gradient background
- `client/src/pages/dashboard.tsx` - Main dashboard with animated tab indicator, badge counts, mobile sidebar
- `client/src/components/tab-caisse.tsx` - Cash register: 2-column layout (revenue form + balance/reset | sticky note), type-to-confirm reset
- `client/src/components/tab-colis.tsx` - Parcel tracking: sortable columns, pagination, search, status/date filters, CSV import
- `client/src/components/tab-stats.tsx` - Monthly statistics tab
- `client/src/components/tab-depenses.tsx` - Expenses tab (factures + salaires)
- `client/src/components/tab-annual.tsx` - Annual summary tab (admin only)
- `client/src/components/tab-attendance.tsx` - Employee attendance tracking
- `client/src/components/app-header.tsx` - Header with user info, theme toggle, settings
- `client/src/components/settings-modal.tsx` - Admin settings: password management, backup/restore, audit log with week/month filters
- `client/src/hooks/use-websocket.ts` - WebSocket hook for real-time cache invalidation
- `client/src/hooks/use-animated-counter.ts` - Animated number counter hook
- `client/src/hooks/use-undo-delete.tsx` - Undo delete pattern with toast
- `client/src/lib/helpers.ts` - Date formatting, month helpers
- `client/src/lib/export.ts` - CSV and print export utilities
- `server/routes.ts` - All API routes with Zod validation, rate limiting
- `server/storage.ts` - Database storage layer with bcrypt password handling
- `server/db.ts` - Database connection
- `server/seed.ts` - Seed data with bcrypt migration for existing passwords
- `shared/schema.ts` - Drizzle schema definitions

## Authentication
- Two users: admin (administrateur), abdessalem (employe). Initial passwords come from ADMIN_PASSWORD / EMPLOYE_PASSWORD, or are generated and printed once in the server logs on first start
- Passwords bcrypt-hashed; plain-text passwords auto-migrated on startup
- Admin can edit/delete, change passwords, import data, backup/restore
- Employee can only add data
- Session-based auth with PostgreSQL session store (connect-pg-simple)

## Security Features
- bcrypt password hashing with automatic migration
- Rate limiting: 5 login attempts/min per IP, 200 general API requests/min
- Zod validation on all POST/PUT routes including restore endpoint
- WebSocket path: `/ws`

## Database Tables
- users, transactions, caisse_resets, colis, factures, salaires, salary_config, salary_payments, attendance, sticky_notes, audit_log, session (auto-created)

## Key Features
- 6 tabs: Caisse, Suivi des Colis, Stats Mensuelles, Bilan Annuel, Dépenses, Présences
- Animated tab navigation with sliding indicator and badge counts
- Mobile sidebar navigation (Sheet component)
- Real-time balance updates with animated counters
- Sortable columns and 20-row pagination on data tables
- Date range and type/status filtering
- CSV import with preview modal and validation
- CSV export and print-to-PDF
- Type-to-confirm ("VIDER") for destructive caisse reset
- Undo delete with toast notification
- WebSocket real-time sync across browser tabs
- Backup download and restore from JSON
- Role-based access control
- Dark mode support

## API Endpoints (Notable)
- `POST /api/transactions/bulk` - Bulk insert transactions (admin)
- `POST /api/colis/bulk` - Bulk insert colis (admin)
- `GET /api/backup` - Download full database backup as JSON
- `POST /api/restore` - Restore from backup JSON (Zod-validated, admin)
- `GET/PUT /api/sticky-note` - Persistent sticky notes

## Design
- Color scheme: ivory/navy/gold — warm ivory background (#FAF8F4), deep navy primary (#1E3A6E), amber-gold accent (#C97D0A), sand borders
- Header/sidebar: always dark navy (#0F1E3C) regardless of light/dark mode — using `.bg-header` CSS utility
- Dark mode: night navy background (#0B1629), warm ivory text, gold becomes the primary action color
- Typography: DM Serif Display for all headings (h1–h6), Inter for body/UI
- All UI text is in French
- Monetary values in Tunisian Dinars (DT), whole integers only

## Recent Changes
- Caisse tab simplified to 2-column layout: revenue form + balance/reset | sticky note
- Salary payment tracker added to Dépenses tab (salary_payments table)
- Audit log in settings has week/month/all filter buttons
- Color-accent switcher removed; single refined ivory/navy/gold theme
- DM Serif Display added for headings; Inter replaces Figtree for body
- Chart palette: navy → teal → violet → gold → coral (tab-stats.tsx)
