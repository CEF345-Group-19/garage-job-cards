# Changelog

All notable changes to **WrenchCard** (Garage Job Cards) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned
- Connect `public/js/api.js` (`USE_MOCK = false`) to the completed Express API.
- Add seed script and Supertest API tests for all Must requirements.
- Tag `v0.9.0` (pre-release) after back-end integration and `v1.0.0` before the exam defense.
- Add French translation dictionary alongside `public/js/strings.js`.

### Added
- WrenchCard mobile-first front end in `public/` with zero external dependencies (works offline).
- Design system (`public/css/styles.css`) supporting 360 px phones and 1280 px laptops, bottom navigation on phones, sidebar on desktop, status badges with color + dot + text, accessible focus states, `prefers-reduced-motion`, and `@media print` receipt layout.
- Shared API client (`public/js/api.js`) with a single `USE_MOCK` flag, Bearer token storage, unified `{ error, message }` error handling, offline detection, and realistic Buea workshop mock data.
- Centralized UI text (`public/js/strings.js`) for future French localization.
- Pure, Jest-testable business rules and validators (`public/js/utils.js`) and 28 unit tests (`tests/utils.test.js`) named with requirement IDs.
- Screens: Login (with collapsible mock demo accounts), role-aware Home dashboard, Job cards list with status filters and registration search, New job card form (< 60 s), Job card detail with ordered 5-step status stepper, Parts used with stock validation (`Only N in stock`) and unbilled-parts close guard, Labour charge editor and live bill total, Owner Parts & stock management (low-stock highlight, add part, restock, edit price/alert level), Owner Daily report, and printable Customer bill / receipt.
- Documentation & release hygiene: `README.md` (Windows commands), `docs/api.md` (with "Needs from the back end"), `docs/user-guide.md` with phone screenshots in `docs/images/`, `docs/decisions.md`, report Appendices A & B in `docs/report/`, GitHub issue templates (`bug_report.md`, `change_request.md`), `pull_request_template.md`, and weekly `dependabot.yml` for npm.
- ESLint flat config (`eslint.config.js`) for Node, browser scripts (`public/**/*.js`), and Jest (`tests/**/*.js`).

### Fixed
- Mobile `360px` back-link chevron icon sizing, single-line vehicle registration plates, uppercase placeholder leak on the registration input, and daily report column order so `Total` is visible without horizontal scrolling on phones.
- Replaced accidental `.gitignore` content in root `README.md` with the full project README.

## [0.1.0] - 2026-12-07

### Added
- Initial repository setup and Express back-end skeleton (`backend/`) with `GET /api/health`.
