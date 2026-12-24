# Design Decision Records

Short records of the main architectural and front-end choices for **WrenchCard** (Garage Job Cards, CEF 345 Group 19).

---

## D-01: Plain HTML, CSS, and JavaScript with no build step or CDNs
- **Date:** 2026-12-24
- **Context:** The classroom has no internet, students use phones on slow 3G connections, and the course requires every page to load in under 3 seconds on 3G.
- **Decision:** Build the entire front end in `public/` using plain HTML5, one CSS design-system file, inline SVG icons/logo, system font stack, and plain ES6 browser scripts (`sourceType: 'script'`). Zero frameworks, zero CDN links, zero external fonts.
- **Consequences:** Works 100% offline, tiny payload, instant edits without a build step, and passes ESLint with the course config. Requires manual DOM templates and strict escaping via `escapeHtml()`.

## D-02: Single-page shell with hash routing (`#home`, `#jobs`, `#parts`)
- **Date:** 2026-12-24
- **Context:** Opening multiple separate HTML pages would reload CSS/JS on every tap and require extra server route fallbacks for dynamic URLs like `/jobs/1006`.
- **Decision:** Use one `public/index.html` shell and a small hash router in `public/js/app.js` (`#login`, `#home`, `#jobs`, `#jobs/new`, `#jobs/:id`, `#jobs/:id/receipt`, `#parts`, `#report`).
- **Consequences:** Smooth mobile navigation with zero flicker, shared header/bottom-nav state, and works on any static server (`express.static('public')` or local preview) with zero rewrite rules.

## D-03: Shared `api.js` client with a single `USE_MOCK` flag
- **Date:** 2026-12-24
- **Context:** The front end must be completed and demo-ready while the back-end team builds the database and REST API endpoints in `backend/`.
- **Decision:** Put every network call behind `public/js/api.js`, controlled by `var USE_MOCK = true;`. Mock data mimics a Buea workshop in `localStorage` and enforces the same validation, status order, stock deduction, unbilled-parts rule, and `{ error, message }` error shape documented in `docs/api.md`.
- **Consequences:** Full end-to-end demo works offline today. Connecting the real API requires changing only `USE_MOCK` to `false`.

## D-04: Centralized `strings.js` object for future French translation
- **Date:** 2026-12-24
- **Context:** Buea and Cameroon workshops commonly operate in English and French. Adding French later would be error-prone if text were scattered across view files.
- **Decision:** Place all visible UI text inside `window.WrenchCard.strings` in `public/js/strings.js`.
- **Consequences:** Translating the app to French becomes a single-file swap (one clean future PR) instead of editing every screen.

## D-05: Whole-number XAF integers and `utils.js` pure functions
- **Date:** 2026-12-24
- **Context:** XAF has no subunit in daily workshop use, and floating-point arithmetic introduces rounding errors. Core rules must also be unit-testable with Jest without a browser DOM.
- **Decision:** Store and calculate all money as whole integers formatted by `formatXAF` (`23 500 XAF`). Export all formatting, status-transition, unbilled-parts, stock, and validation functions from `public/js/utils.js` using a dual browser/CommonJS wrapper.
- **Consequences:** Accurate bills with zero decimals, and 28 fast Jest unit tests run directly against the same pure functions used by the UI.

## D-06: Local date formatting for `Africa/Douala` (UTC+1)
- **Date:** 2026-12-24
- **Context:** Using `new Date().toISOString().slice(0, 10)` converts times between midnight and 00:59 in Cameroon (UTC+1) to yesterday's UTC date.
- **Decision:** Format `YYYY-MM-DD` dates in `utils.todayISO()` using local `getFullYear()`, `getMonth()`, and `getDate()` components.
- **Consequences:** Jobs created or completed just after midnight appear on the correct business day in the workshop's daily report.

## D-07: Document back-end stack mismatch (`mysql2` vs SQLite) without editing `backend/`
- **Date:** 2026-12-24
- **Context:** The existing `backend/` skeleton uses `mysql2` and `cors` (created earlier by teammates), whereas course guidelines recommend SQLite (`node:sqlite`) and a single Express server serving `public/` without CORS.
- **Decision:** Leave `backend/` untouched so we do not step on teammates' work. Keep the front end decoupled via the REST contract in `docs/api.md` and flag the decision for the group in "Needs from the back end".
- **Consequences:** Zero merge conflicts with back-end teammates, and the front end works identically once the agreed API contract is served.
