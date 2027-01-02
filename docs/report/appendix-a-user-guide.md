# Appendix A: GARCARD User Guide

*Draft appendix for the CEF 345 Group 19 final report.*

See the illustrated guide with screenshots in [`docs/user-guide.md`](../user-guide.md).

## Roles & Key Capabilities
- **Service Admin:** manages garage accounts, subscription plans, and suspension; cannot view internal garage job cards (NFR-004).
- **Garage Administrator (Owner):** full control within own garage; moves jobs back a stage with a reason (FR-037); overrides unpaid collection recording a debt (FR-048); resets user passwords (FR-010); manages reports and VAT settings (FR-045).
- **Head of Department (HOD):** reception & billing permissions plus diagnosis and parts editing.
- **Secretary:** registers customers and vehicles, opens job cards, assigns mechanics, bills and hands over vehicles; cannot edit diagnosis or parts used.
- **Mechanic:** works on assigned job cards; never sees estimate or bill totals (FR-041); sees customer phone numbers only on assigned cars (FR-042).
- **Customer:** signs in with email and password, views own job cards, approves or rejects estimates with timestamps (FR-020/FR-021/FR-044), views invoices/receipts and diagnosis notes.
