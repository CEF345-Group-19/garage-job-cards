# GARCARD Design Decision Records

Short records of important architectural, workflow, and design decisions for **GARCARD** (Multi-Garage Job Card Management System — CEF 345 Group 19).

---

## D-01: React + Vite + JavaScript (JSX) in `client/`
- **Date:** 2027-01-02
- **Context:** The multi-garage SRS (5 user roles, bay board, ticket workflows, customer portal, reports, offline sync queue) is much richer than a single-workshop tool and benefits from component reuse, route splitting, and fast Vitest testing. The team's ESLint setup targets JavaScript rather than TypeScript.
- **Decision:** Build the front end in `client/` using React 18, Vite 5, React Router 6, plain JSX (`.jsx`/`.js`), and Vitest + Testing Library. Keep root `npm run dev` / `npm start` pointing to `backend/` so teammates are unaffected.
- **Consequences:** Clean modular code, route-level code splitting for fast 3G loads (NFR-005), zero TypeScript build complexity, and one unified deployment once Express serves `client/dist`.

## D-02: Unified 8-stage job status workflow (+ Waiting for Parts & Cancelled)
- **Date:** 2027-01-02
- **Context:** The SRS contradicts itself: FR-025 lists 7 statuses (`Received`, `Waiting for Approval`, `In Progress`, `Waiting for Parts`, `Completed`, `Collected`, `Cancelled`), while page 8's diagram/clarification adds `Diagnosing`, `Quality Check`, and `Ready for Collection`.
- **Decision:** Standardize on one linear workflow enforced inside a single pure, unit-tested module (`client/src/lib/jobStatus.js`):
  `received → diagnosing → waiting_for_approval → in_progress ↔ waiting_for_parts → completed → quality_check → ready_for_collection → collected`, plus `cancelled` when the customer rejects an estimate.
  Enforces FR-038 (approval before work starts), FR-039 (added line after approval returns to waiting for approval), FR-037 (owner-only move back 1 stage with reason), FR-031 (invoice at Completed), and FR-035/FR-048 (zero balance or owner override on current bill only).
- **Consequences:** Changing the order later means editing one file. Note that `waiting_for_parts → in_progress` is a normal forward loop (mechanics allowed, no reason required), separate from FR-037 backward moves.

## D-03: Workshop Ticket design direction & self-hosted fonts
- **Date:** 2027-01-02
- **Context:** Generic SaaS dashboards look indistinguishable from templates, and the classroom has no internet (zero runtime CDN links allowed).
- **Decision:** Design around the **printed workshop job ticket** metaphor: warm drafting-paper background (`#f2efe8`), deep graphite ink (`#171a1e`), perforated dashed tear edges, ruled ledger rows, tilted semantic status stamps (always color + icon + text), and one signal-orange accent (`#c9410e`).
  Self-host three open-license `.woff2` fonts (141 KB total) inside `client/public/fonts/`:
  - **Barlow Condensed** (headings & KPI numbers) — SIL Open Font License 1.1
  - **Source Sans 3** (body copy) — SIL Open Font License 1.1
  - **IBM Plex Mono** (job numbers, plates, XAF totals) — SIL Open Font License 1.1
- **Consequences:** Distinctive, tactile garage identity with crisp tabular money alignment and 100% offline font loading.

## D-04: Dual-adapter API client (`mock` and `real`) switched by `.env`
- **Date:** 2027-01-02
- **Context:** Several SRS endpoints (job card list/detail, invoices, reports, notifications, sync) are not yet merged to `main`.
- **Decision:** Wrap every request in `client/src/api/index.js`, choosing between `mockAdapter.js` (persisted in `localStorage` with Buea seed data for all 10 statuses, 3 departments, 12 customers, and 2 garages including 1 suspended) and `realAdapter.js` (`/api/v1` with nested `{ error: { code, message } }` handling) via `VITE_API_MODE`.
- **Consequences:** Full end-to-end offline demo works today, and switching to the real backend takes one env variable change.

## D-05: Lightweight English / French i18n context (`NFR-018`)
- **Date:** 2027-01-02
- **Context:** Buea garages serve English and French speakers. No heavy i18n library is necessary.
- **Decision:** Store every visible string inside `client/src/lib/i18n.js` (`MESSAGES.en` and `MESSAGES.fr`) with an instant `EN / FR` toggle persisted in `localStorage`.
- **Consequences:** Zero extra bundle weight, immediate language switching without reload, and complete FR coverage.

## D-06: Whole-integer XAF & local `Africa/Douala` (UTC+1) dates
- **Date:** 2027-01-02
- **Context:** NFR-012 forbids decimal XAF amounts, and Cameroon sits in UTC+1 where `toISOString().slice(0, 10)` assigns midnight–00:59 jobs to yesterday.
- **Decision:** Centralize rounding, VAT, balance math, and local `YYYY-MM-DD` formatting in `client/src/lib/money.js`.
- **Consequences:** Consistent `23 500 XAF` display and accurate daily business dates.
