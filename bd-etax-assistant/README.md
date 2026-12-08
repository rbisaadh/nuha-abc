<div align="center">

# 🇧🇩 BD e-Tax Assistant

**File your Bangladesh personal income tax return with confidence.**
An interview-driven AI skill, an offline tax & wealth-statement checker, and a browser autofill that prepares your NBR e-return draft and stops at **Return View** for you to review.

![AY](https://img.shields.io/badge/Assessment%20Year-2026--27-006a4e)
![Portal](https://img.shields.io/badge/Portal-etaxnbr.gov.bd-2e7d32)
![Node](https://img.shields.io/badge/Node-%3E%3D18-339933)
![License](https://img.shields.io/badge/License-MIT-blue)
![PRs](https://img.shields.io/badge/PRs-welcome-brightgreen)

</div>

---

## ✨ What's inside

| Part | What it does |
|---|---|
| 🧠 [`skill/`](skill/bd-tax-return-assistant) | An AI-assistant skill: interviews you, checks your past returns, explains every number, fills the portal step by step, and prepares a pack for your tax lawyer |
| 🧮 [`autofill/src/check.js`](autofill/src/check.js) | Offline estimate of your tax, rebate and wealth-statement **Difference**, with plain-language warnings |
| 🤖 [`autofill/src/fill.js`](autofill/src/fill.js) | Playwright script: you sign in, it fills the draft from your data file, saves each page, and opens **Return View**. It never pays or submits |
| 📚 [`docs/`](docs) | Rules for AY 2026-27, the wealth statement explained, portal walkthrough |

---

## 🏛️ Official government websites

| Service | Link | Use it for |
|---|---|---|
| **e-Return** (file online) | [etaxnbr.gov.bd](https://etaxnbr.gov.bd) | Register, file, pay, download acknowledgement |
| **e-Return archive** | [archive.etaxnbr.gov.bd](https://archive.etaxnbr.gov.bd) | Returns from older assessment years |
| **Return / PSR verify** | [etaxnbr.gov.bd/#/submission-verification](https://etaxnbr.gov.bd/#/submission-verification) | Verify a return or PSR (Proof of Submission of Return) |
| **e-TIN** | [secure.incometax.gov.bd](https://secure.incometax.gov.bd/TINHome) | Register for a TIN, download TIN certificate |
| **eTaxService (help desk)** | [ticket.etaxnbr.gov.bd](https://ticket.etaxnbr.gov.bd) | Raise a ticket with the NBR support team |
| **eTDS** | [etds.gov.bd](https://etds.gov.bd/login) | Source-tax deduction and payment |
| **TRMS** | [trms.nbr.gov.bd](https://trms.nbr.gov.bd) | Find a registered tax representative |
| **NBR** | [nbr.gov.bd](https://nbr.gov.bd) | Income Tax Act 2023, SROs, circulars |

### 📸 Screenshots

| NBR landing | e-Return sign-in | Return / PSR verify |
|---|---|---|
| ![Landing](docs/screenshots/01-nbr-landing.jpg) | ![Sign-in](docs/screenshots/02-ereturn-sign-in.jpg) | ![Verify](docs/screenshots/03-return-verify-psr.jpg) |

---

## 📅 Key rules for AY 2026-27 (income year 1 Jul 2025 - 30 Jun 2026)

> Always check the portal: its **Tax & Payment** page is the final calculation. Full details in [`docs/RULES_AY2026-27.md`](docs/RULES_AY2026-27.md).

| Topic | Rule |
|---|---|
| ⏰ When to file | 1 Jul-30 Sep: **5% rebate** (max Tk 25,000) · 1 Oct-31 Dec: no extra tax · from 1 Jan: **extra tax** |
| 💸 Tax-free income | First **Tk 4,00,000** (higher for women, 65+, disabled, third gender, freedom fighters) |
| 📈 Slabs (as the portal computes) | 10% next 3 lakh · 15% next 4 lakh · then 20%, 25%, 30% |
| 💼 Salary exemption | Lower of **1/3 of salary** or **Tk 5,00,000**, covering all allowances |
| 🪙 Investment rebate | Lowest of **3% of taxable income** or **10% of eligible investment** (portal); DPS up to **Tk 1,20,000** a year; FDR does not count |
| 🤲 Approved donations | Deducted from income (e.g. As-Sunnah Foundation via banking channel, until June 2029) |
| 🏦 Interest | Bank/DPS/FDR interest is income; the bank's tax deducted is a credit |
| 🧾 Minimum tax | **Tk 5,000** |
| 📄 Uploads | None. Keep your documents for audit |

---

## 🚀 Quick start

### 1) Use the AI skill
Add [`skill/bd-tax-return-assistant`](skill/bd-tax-return-assistant) as a skill in your AI assistant (zip the folder, or copy it into your skills directory). Then say: *"Help me file my tax return."*

### 2) Check your numbers offline
```bash
cd autofill
npm install
npm run check:example                           # see a sample run
cp .env.example .env
cp data/return.example.json data/return.json   # enter your REAL figures
npm run check
```

### 3) Prepare your draft on the portal
```bash
npm run setup     # one-time: installs Chromium for Playwright
npm run fill      # opens a browser; you sign in; it fills; it stops at Return View
```
Choose steps with `STEPS=` in `.env`. Review every page, then **you** click **Pay Now** → **Proceed to online return** → OTP.

---

## 🔐 Safety by design
- You sign in yourself; the scripts never read or store your password or OTP.
- `.env`, `data/return.json` and the browser profile are in `.gitignore`; they never leave your computer.
- The fill script **refuses** to click Pay Now, Proceed to online return or Submit.
- `check` explains any wealth-statement gap and its likely cause. It never invents figures to hide one.

> ⚠️ **Honest figures only.** Covering a gap with cash, assets or expenses you can't prove can lead to tax, penalties and confusion in later years. When in doubt, take [`docs/WEALTH_STATEMENT.md`](docs/WEALTH_STATEMENT.md) and the lawyer-pack template to a tax practitioner.

---

## 🗂️ Project structure
```
bd-etax-assistant/
├── skill/bd-tax-return-assistant/   AI skill (SKILL.md + references + templates)
├── autofill/
│   ├── src/check.js                 offline tax + wealth check
│   ├── src/fill.js                  portal draft autofill (Playwright)
│   ├── src/rules.js                 AY 2026-27 rates
│   ├── data/return.example.json     example data (copy → return.json)
│   └── .env.example                 settings
├── docs/                            rules, wealth statement, portal guide, screenshots
├── CONTRIBUTING.md
└── LICENSE
```

---

## 🤝 Contributing
Rules change every budget and the portal changes often. Help keep this accurate:
- Update rates in [`autofill/src/rules.js`](autofill/src/rules.js) and [`docs/RULES_AY2026-27.md`](docs/RULES_AY2026-27.md) with a source link.
- Fix portal selectors in `fill.js` when a page changes (include a screenshot without personal data).
- Add FAQ entries to the skill from real filing questions.

See [CONTRIBUTING.md](CONTRIBUTING.md).

---

## ⚖️ Disclaimer
This project is for education and personal convenience. It is not tax or legal advice and is not affiliated with the National Board of Revenue. Verify rules on official sources and consult a registered tax practitioner for your situation.

## 📄 License
[MIT](LICENSE)
