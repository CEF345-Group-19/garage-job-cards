# WrenchCard User Guide

A simple step-by-step guide for the **garage owner** and **mechanics** using WrenchCard on a phone or laptop. No technical words needed.

---

## 1. Sign in

1. Open WrenchCard in your phone browser.
2. Type your **phone number** and **password**.
3. Tap **Sign in**.
4. During classroom testing with demo data, tap **Demo accounts (mock mode)** and press **Use** next to Owner or Mechanic to fill the form quickly.

![Login screen on a 360px phone](images/01-login-phone.png)

---

## 2. Check the workshop overview (Home)

- **Owner** sees: open jobs, jobs ready for pickup, low-stock parts, today's total billed amount, active job cards, and parts that need restocking.
- **Mechanic** sees: **My open jobs** assigned to them, so they know which car to work on next.

| Phone view (360 px) | Laptop view (1280 px) |
| --- | --- |
| ![Owner home screen on phone](images/02-home-owner-phone.png) | ![Owner home dashboard on laptop](images/03-home-owner-desktop.png) |

---

## 3. Find a car (Job cards list)

1. Tap **Job cards** at the bottom of your phone (or on the left menu on a laptop).
2. Type part of the **number plate** (for example `SW 219`) in the search box to find a car fast.
3. Tap a status tab (**All**, **Received**, **Diagnosed**, **In repair**, **Completed**, **Collected**) to filter the list.
4. Newest job cards appear at the top. A yellow badge warns you if a car still has unbilled parts.

![Job cards list with search and status tabs](images/04-jobs-list-phone.png)

---

## 4. Open a new job card (under 60 seconds)

1. Tap **New card** (bottom menu) or **+ New job card**.
2. Fill in the customer's **name**, **phone number**, **vehicle registration**, **problem description**, and choose the **assigned mechanic**.
3. Optionally enter the car's make/model and an initial labour estimate in XAF.
4. Tap **Create job card**. The new card opens right away with status **Received**.

![New job card form](images/05-new-job-phone.png)

---

## 5. Move a car to the next status

Cars move strictly in order — no skipping steps:

**Received → Diagnosed → In repair → Completed → Collected**

1. Open the job card.
2. Check the **Job status** bar at the top.
3. Tap the **Move to ...** button to advance one step.
4. Before marking a job **Collected**, WrenchCard asks you to confirm that the customer has paid and taken the car.

> **Why is the button blocked?**
> A job cannot be marked **Completed** or **Collected** while it still has **unbilled parts**. A yellow box names the exact missing part(s). Scroll down to **Parts used** and tap **Mark billed** on each unbilled item first.

![Job card detail showing status stepper and unbilled-parts warning](images/06-job-detail-unbilled-phone.png)

---

## 6. Add parts and update labour

1. Open the job card and scroll to **Parts used**.
2. Pick the part from the dropdown (it shows the price and how many are left in stock).
3. Type the **quantity** used. If you enter more than the stock on hand, WrenchCard stops you and shows **`Only N in stock`**.
4. Leave **Mark as billed on invoice** ticked if the part should be charged to the customer right away.
5. Tap **Add part**. Stock decreases automatically.
6. Made a mistake? Tap **Remove** on the part line and confirm — the stock returns to the shelf count.
7. Under **Bill summary**, update the **Labour charge (XAF)** and tap **Save labour**. The total updates live: **Parts total + Labour charge = Total bill**.

---

## 7. Print or share the customer bill

1. Open the job card and tap **View printable bill**.
2. Review the customer details, parts list, labour charge, and **TOTAL DUE** in XAF.
3. Tap **Print / Save PDF** to print on paper or save a PDF straight from your phone.

![Printable customer bill](images/09-receipt-phone.png)

---

## 8. Manage parts and stock (Owner only)

1. Tap **Parts** in the menu.
2. Low-stock parts (at or below their alert level) are highlighted with a **red left border** and a **Low stock** badge.
3. Tap **Low stock only** to see just the items you need to buy.
4. To add a new item, tap **+ Add new part**, fill the form, and tap **Add part**.
5. To record a delivery, tap **Restock** on a part, enter the quantity received, and tap **Add stock**.
6. To change the price or alert level, tap **Edit price** on the part card and tap **Save**.

![Parts and stock screen showing low-stock alert](images/07-parts-stock-phone.png)

---

## 9. View the daily report (Owner only)

1. Tap **Report** in the menu.
2. Use **Report date** to pick any day.
3. Check the four totals for that day: **Billed total**, **Parts**, **Labour**, and **Jobs completed**.
4. Below the cards, **Totals by day** lists recent days, and **Low-stock parts** reminds you what to restock.

![Daily report screen on phone](images/08-daily-report-phone.png)

---

## 10. Sign out and offline tip

- Tap **Sign out** in the top-right corner when you finish using a shared phone.
- If the phone loses internet connection, a red bar at the top reads **No connection. Check your data and try again.** Wait until signal returns before retrying.
- Demo mode works fully offline using sample data stored on the device.
