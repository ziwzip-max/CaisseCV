# Registre de Caisse

## Overview
A full-stack French web application for managing a stationery and office services shop's cash register. Built with React + Express + PostgreSQL.

## Tech Stack
- **Frontend**: React 18 + TypeScript, Tailwind CSS, Shadcn UI components
- **Backend**: Express.js with express-session for auth
- **Database**: PostgreSQL with Drizzle ORM
- **Exports**: Client-side CSV and Print-to-PDF

## Project Structure
- `client/src/App.tsx` - Main app with auth routing
- `client/src/lib/auth.tsx` - Auth context provider
- `client/src/pages/login.tsx` - Login page
- `client/src/pages/dashboard.tsx` - Main dashboard with 4 tabs
- `client/src/components/tab-caisse.tsx` - Cash register tab
- `client/src/components/tab-colis.tsx` - Parcel tracking tab
- `client/src/components/tab-stats.tsx` - Monthly statistics tab
- `client/src/components/tab-depenses.tsx` - Expenses tab
- `client/src/components/app-header.tsx` - Header with user info and settings
- `client/src/components/settings-modal.tsx` - Admin password settings
- `client/src/components/delete-modal.tsx` - Reusable delete confirmation
- `client/src/lib/helpers.ts` - Date formatting, month helpers
- `client/src/lib/export.ts` - CSV and print export utilities
- `server/routes.ts` - All API routes
- `server/storage.ts` - Database storage layer
- `server/db.ts` - Database connection
- `server/seed.ts` - Seed data for initial setup
- `shared/schema.ts` - Drizzle schema definitions

## Authentication
- Two users: admin/dietpi (administrateur), abdessalem/youyou (employe)
- Admin can edit/delete, change passwords
- Employee can only add data
- Session-based auth with express-session

## Database Tables
- users, transactions, caisse_resets, colis, factures, salaires

## Key Features
- 4 main tabs: Caisse, Suivi des Colis, Stats Mensuelles, Depenses
- Real-time balance updates
- Role-based access control
- Export to CSV and print-to-PDF
- Mobile responsive design
- Amber/saffron color theme

## Design
- Color scheme: amber/saffron yellow primary, white backgrounds, subtle grays
- All UI text is in French
- Monetary values in Tunisian Dinars (DT), whole integers only
