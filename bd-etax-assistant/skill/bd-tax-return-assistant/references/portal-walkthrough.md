# Portal walkthrough - etaxnbr.gov.bd

## 1. Access and history
- Landing page -> eReturn -> "I am already registered" -> sign in (user types TIN, password, OTP).
- Assessment Year selector (top bar) changes every view; confirm the "Change" dialog.
- Tax Record: Acknowledgement, Return, Challan, History. Pages load slowly; wait for content before concluding "no data".
- Older years: archive.etaxnbr.gov.bd -> History -> Online Archive / Offline Archive.
- Also search the user's email for acknowledgement slips and bank/fund tax certificates.

## 2. Filing tabs (Submission -> Regular e-Return)
1. **Assessment** - Resident; tick income heads (Employment, Financial Assets, ...).
2. **Additional information** - location of main income; Claim rebate; Donation 6th Schedule; IT-10B triggers (wealth > threshold, motor car, offshore, shareholder director, house property). A motorcycle is not a "motor car".
3. **Income -> Employment** - Private; employer; designation; Shareholder Director tick; components. Check Employment Summary.
4. **Income -> Financial Assets** - type "Interest/Profit (Bank/FI)"; one row per account: bank, account type, branch, account no (user), gross interest, fees, TDS, year-end balance. A new row needs the previous row complete.
5. **Rebate** - tick categories; DPS row (bank, account no by user, deposit), mutual fund row (name, account no by user, issue date, amount).
6. **Donation (6th Schedule)** - category (e.g. As-Sunnah Foundation), donor bank/account, receipt no/date, receiver bank/account (user), amount.
7. **Expenditure (IT-10BB)** - category totals + comments; expand collapsible groups; last year's tax paid and TDS under "Tax, Charges paid".
8. **Assets & Liabilities (IT-10B)** - "Import and Autofill" from last year, then fix every row: remove last year's one-off items (e.g. a loss), update balances, add new purchases as new rows (Purchase), set required dropdowns (land type), add bank rows, liabilities. Read Summary -> Difference.
9. **Tax & Payment** - read only: gross tax, rebate, TDS, net payable. Pay Now is the user's.
10. **Return View** - full IT-11GA, IT-10BB, IT-10B. Final check.

## 3. Quirks
- Totals recalculate only on real key events: click field, End, type, Backspace/Tab.
- After a login is filled by an assistant tool, scripts may be blocked on the site: use element refs + keyboard only; native dropdowns may need the user.
- Required-field errors block Save Draft; list them and hand account fields to the user.
- Sessions expire; the user signs in again.
- "Unsaved changes" dialog when switching tabs: choose Save and Continue.
- Transient errors (e.g. "NSD service is currently down"): retry later.
- No uploads anywhere. Keep documents for audit.
