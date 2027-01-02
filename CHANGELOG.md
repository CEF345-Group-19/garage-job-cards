# Changelog

All notable changes to **GARCARD** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), using [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added — Phase 1 (`fe-phase1-foundation-ofe`)
- React 18 + Vite 5 + React Router 6 front end in `client/` with route-level code splitting.
- Workshop-ticket design system (`tokens.css`, `global.css`), custom inline SVG logo & single-stroke icon set, tilted semantic status stamps (color + icon + text), perforated ticket edges, and desktop Bay Board / mobile ticket list.
- Self-hosted open-license `.woff2` fonts (`Barlow Condensed`, `Source Sans 3`, `IBM Plex Mono`) — zero external runtime requests.
- Pure, unit-tested domain modules: `jobStatus.js` (Decision 5 unified 8-stage workflow + `waiting_for_parts` loop + `cancelled`), `permissions.js` (all 6 role tiers including `hod`, FR-041/FR-042), `money.js` (whole XAF, VAT, balance, UTC+1 local dates), `validators.js`.
- Bilingual English / French dictionary and instant `EN / FR` toggle (`NFR-018`).
- Dual-adapter API client (`mockAdapter.js` persisted in `localStorage` with Buea seed data across all 10 statuses, 3 departments, 12 customers, 2 garages; `realAdapter.js` matching `/api/v1` nested error envelope).
- Screens: Login (with suspended-garage block & demo role picker), Role-aware Dashboards (Owner/HOD/Secretary Bay Board, Mechanic assigned list, Customer portal summary, Service Admin private tenant overview), Customers & multi-vehicle profiles, Vehicles & service history, Job cards search/filter list, ≤3-tap New job card ticket with inline quick customer/vehicle modals, and printed-ticket Job card detail with stepper & owner move-back modal.
- 22 Vitest unit & component tests across `jobStatus`, `permissions`, `money`, and `LoginPage`.
- Documentation updates: `README.md`, `docs/api.md` (with Questions for the Analyst & Needs from the Back End), `docs/decisions.md`, `docs/user-guide.md`, `CHANGELOG.md`, `.github/` issue/PR templates & Dependabot, and `docs/report/` appendices.

### Fixed
- Fixed `jobStatus.js` so resuming from `waiting_for_parts` to `in_progress` is treated as a forward loop rather than an owner-only backward revert (caught by Vitest).
- Mobile 360 px layout polish: single-line phone numbers and card view on Customers, balanced odd KPI card on Dashboard, concise tab labels on Job Card Detail, and removed redundant status stamps inside Bay Board cards.
- Updated `eslint.config.js` to support `client/` JSX, `backend/` ESM, and `ignoreRestSiblings` for intentional field stripping.

## [0.1.0] - 2027-01-01
### Added
- Express 5 + PostgreSQL backend migrations `001`–`006`, auth sessions, garages, customers, vehicles, estimates, payments, receipts, debts, and job requests (merged via PRs #19–#22).
