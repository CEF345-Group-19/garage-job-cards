# Appendix A: User Guide (WrenchCard — Garage Job Cards)

*Draft appendix for the CEF 345 Group 19 final report.*

This appendix explains how the workshop owner and mechanics operate **WrenchCard** on a smartphone (360 px or wider) or laptop.

## A.1 User Roles

| Role | Main Tasks |
| --- | --- |
| **Owner** | View workshop overview, open/update job cards, manage parts stock and prices, view daily earnings reports, print customer bills. |
| **Mechanic** | View assigned open jobs, create new job cards, move cars through repair stages, record parts used and labour charges, print customer bills. |

## A.2 Key Workflows

1. **Sign in:** Enter phone number and password. On demo builds, select **Demo accounts (mock mode)** to prefill test credentials (`670000001` / `owner123` for Owner; `677112233` / `mech123` for Mechanic).
2. **Overview (Home):** Owners see 4 KPI cards (*Open jobs*, *Ready for pickup*, *Low-stock parts*, *Today's total*). Mechanics see *My open jobs*.
3. **Search & filter jobs:** Open **Job cards**, type part of a number plate (e.g. `SW 219 BC`), or select a status filter tab.
4. **Create a job card:** Tap **New card**, enter customer name, phone, vehicle registration, problem, and mechanic, then tap **Create job card** (designed to take under 60 seconds).
5. **Advance repair status:** Open a job card and tap **Move to [next status]**. Steps run strictly in order: *Received → Diagnosed → In repair → Completed → Collected*.
6. **Record parts and prevent lost billing:** Under **Parts used**, choose a part, enter quantity, and tap **Add part**. Quantities above available stock are rejected with **`Only N in stock`**. If any part remains unbilled, WrenchCard blocks closing (*Completed* / *Collected*) and names the unbilled part(s).
7. **Labour & bill summary:** Edit **Labour charge (XAF)** and tap **Save labour**. Totals show whole XAF integers (e.g. `43 500 XAF`).
8. **Printable customer bill:** Tap **View printable bill**, then **Print / Save PDF**. Navigation chrome hides automatically when printing.
9. **Parts & stock (Owner):** Monitor red-bordered low-stock alerts, add new parts, restock deliveries, and update prices or alert thresholds.
10. **Daily report (Owner):** Pick a date to view *Billed total*, *Parts*, *Labour*, *Jobs completed*, *Totals by day*, and *Low-stock parts*.

> Full illustrated instructions with phone and laptop screenshots are maintained in [`docs/user-guide.md`](../user-guide.md) and `docs/images/`.

## A.3 Troubleshooting for Workshop Staff

- **"No connection" banner:** Check mobile data or Wi-Fi and tap **Try again** once reconnected.
- **"Owner access required":** Parts management and daily reports are restricted to the owner account.
- **Session expired:** Sign in again using your phone number and password.
