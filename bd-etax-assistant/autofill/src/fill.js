// Fills your NBR e-return DRAFT from your data file and stops at Return View.
// - You sign in yourself (TIN, password, OTP). No credentials are read or stored by this script.
// - It never clicks Pay Now, Proceed to online return, or Submit.
// - Portal layouts change; every step is best-effort. Review every page before paying.
import 'dotenv/config';
import fs from 'node:fs';
import readline from 'node:readline/promises';
import { chromium } from 'playwright';

const BASE = 'https://etaxnbr.gov.bd/#';
const env = process.env;
const dataFile = env.RETURN_DATA || './data/return.json';
if (!fs.existsSync(dataFile)) {
  console.error(`Data file not found: ${dataFile}\nCopy data/return.example.json to data/return.json, enter your real figures, and run npm run check first.`);
  process.exit(1);
}
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const YEAR = env.ASSESSMENT_YEAR || '2026-2027';
const steps = new Set((env.STEPS || '').split(',').map(s => s.trim()).filter(Boolean));
const FORBIDDEN = /pay now|proceed to online return|submit/i;

const ctx = await chromium.launchPersistentContext(env.BROWSER_PROFILE || './.browser-profile', {
  headless: env.HEADLESS === 'true',
  slowMo: Number(env.SLOW_MO || 150),
  viewport: { width: 1280, height: 900 },
});
const page = ctx.pages()[0] || await ctx.newPage();
const log = (...m) => console.log('•', ...m);
const ask = async q => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); const a = await rl.question(q); rl.close(); return a; };

// ---------- helpers ----------
async function click(locator) {
  const text = (await locator.innerText().catch(() => '')) || '';
  if (FORBIDDEN.test(text)) throw new Error(`Refusing to click "${text.trim()}". Paying and submitting are yours to do.`);
  await locator.click();
}
async function typeInto(input, value) {
  if (value === undefined || value === null || value === '') return;
  await input.click();
  await input.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
  await input.press('Backspace');
  await input.type(String(value));
  await input.press('Tab'); // the portal recalculates on key events
}
const inputAfter = label => page.locator(`xpath=(//*[normalize-space(text())="${label}"])[1]/following::input[1]`);
async function fillAfter(label, value) { await typeInto(inputAfter(label), value); }
async function selectAfter(label, option) {
  if (!option) return;
  const sel = page.locator(`xpath=(//*[normalize-space(text())="${label}"])[1]/following::select[1]`);
  await sel.selectOption({ label: option });
}
async function tickLabel(text, on = true) {
  const box = page.locator(`xpath=//*[normalize-space(text())="${text}"]/preceding::input[@type="checkbox"][1]`).first();
  if ((await box.isChecked()) !== on) await box.click();
}
async function answer(question, yes) {
  const group = page.locator(`xpath=//*[contains(normalize-space(.),"${question}")]/ancestor::*[.//input[@type="radio"]][1]`).first();
  await group.locator('input[type="radio"]').nth(yes ? 0 : 1).check();
}
async function saveContinue() {
  await click(page.getByRole('button', { name: 'Save & Continue' }).first());
  await page.waitForTimeout(2500);
  const err = await page.getByText(/Please fill all the required fields/i).count();
  if (err) log('Portal reports required fields on this page. Fill them in the window (account numbers etc.), then press Enter here.'), await ask('Press Enter to continue... ');
}
async function go(path) { await page.goto(`${BASE}${path}`); await page.waitForTimeout(2500); }

// ---------- sign in (manual) ----------
await go('/auth/sign-in');
log('Sign in yourself in the browser window (TIN, password, OTP).');
await page.waitForURL(/user-panel/, { timeout: 10 * 60 * 1000 });
log('Signed in.');

// ---------- assessment year ----------
const yearSel = page.locator('select').first();
if ((await yearSel.inputValue()) !== YEAR) {
  await yearSel.selectOption(YEAR);
  const change = page.getByRole('button', { name: 'Change' });
  if (await change.count()) await change.click();
  await page.waitForTimeout(1500);
}
log('Assessment year', YEAR);

const p = data.profile || {};

if (steps.has('assessment')) {
  await go('/user-panel/assessment/regular-return');
  await tickLabel('Income from Employment', !!data.employment);
  await tickLabel('Income from Financial Assets', (data.financialIncome || []).length > 0);
  await saveContinue();
  log('Assessment saved.');
}

if (steps.has('additional')) {
  await go('/user-panel/additional-information');
  await page.locator('select').nth(1).selectOption({ label: p.location }).catch(() => log('Set "Location of Main Source of Income" manually.'));
  await answer('Claim tax rebate for investment', p.claimRebate);
  await answer('Do you have any donation under 6th Schedule', p.hasDonation6thSchedule);
  await answer('Gross Wealth over', p.grossWealthOver50Lakh);
  await answer('Own Motor Car', p.ownMotorCar); // a motorcycle is not a motor car
  await answer('Own Offshore Property', p.offshoreProperty);
  await answer('Shareholder director of a company', p.shareholderDirector);
  await answer('Have any House Property', p.houseProperty);
  await saveContinue();
  log('Additional information saved.');
}

if (steps.has('employment') && data.employment) {
  const e = data.employment;
  await go('/user-panel/employment');
  await selectAfter('Employment Type', e.type);
  await page.waitForTimeout(800);
  await fillAfter('Name of the Employer', e.employer);
  await fillAfter('Designation', e.designation);
  if (e.shareholderDirector) await tickLabel('Shareholder Director', true);
  await fillAfter('Basic Salary', e.basic);
  await fillAfter('House Rent Allowance', e.houseRent);
  await fillAfter('Medical Allowance', e.medical);
  await fillAfter('Conveyance Allowance', e.conveyance);
  await fillAfter('Festival Bonus', e.festivalBonus || 0);
  await saveContinue();
  log('Salary saved.');
}

if (steps.has('financial') && (data.financialIncome || []).length) {
  await go('/user-panel/financial-assets');
  await selectAfter('Financial Assets Type', 'Interest/Profit (Bank/FI)');
  await page.waitForTimeout(800);
  const rows = data.financialIncome;
  for (let i = 0; i < rows.length; i++) {
    if (i > 0) await page.getByRole('button', { name: 'Add' }).first().click();
    const row = page.locator('table tbody tr').nth(i);
    const selects = row.locator('select');
    await selects.nth(0).selectOption({ label: rows[i].bank }).catch(() => log(`Pick bank "${rows[i].bank}" in row ${i + 1}.`));
    await selects.nth(1).selectOption({ label: rows[i].accountType }).catch(() => log(`Pick account type in row ${i + 1}.`));
    const inputs = row.locator('input');
    const vals = [rows[i].branch, rows[i].accountNo, rows[i].grossInterest, rows[i].fees ?? 0, rows[i].tds, rows[i].yearEndBalance];
    for (let k = 0; k < vals.length; k++) await typeInto(inputs.nth(k), vals[k]);
  }
  await saveContinue();
  log('Financial asset income saved.');
}

if (steps.has('rebate')) {
  const r = data.rebate || {};
  await go('/user-panel/rebate');
  if ((r.dps || []).length) {
    await tickLabel('Deposit Pension Scheme (DPS)', true);
    for (const [i, x] of r.dps.entries()) {
      const row = page.locator(`xpath=//*[normalize-space(text())="Deposit Pension Scheme (DPS)"]/following::table[1]//tbody/tr`).nth(i);
      await row.locator('select').first().selectOption({ label: x.bank }).catch(() => log('Pick the DPS bank.'));
      const inputs = row.locator('input');
      await typeInto(inputs.nth(0), x.accountNo);
      await typeInto(inputs.nth(1), x.deposit);
    }
  }
  if ((r.mutualFund || []).length) {
    await tickLabel('Unit Certificate/Mutual Fund/ETF/Joint Investment Scheme', true);
    for (const [i, x] of r.mutualFund.entries()) {
      const row = page.locator(`xpath=//*[normalize-space(text())="Unit Certificate/Mutual Fund/ETF/Joint Investment Scheme"]/following::table[1]//tbody/tr`).nth(i);
      const inputs = row.locator('input');
      await typeInto(inputs.nth(0), x.name);
      await typeInto(inputs.nth(1), x.accountNo);
      await typeInto(inputs.nth(2), x.issueDate);
      await typeInto(inputs.nth(3), x.amount);
    }
  }
  await saveContinue();
  log('Rebate saved.');
}

if (steps.has('donation') && (data.donations || []).length) {
  await go('/user-panel/donation');
  log('Donation rows use custom dropdowns: choose Category and banks in the window; this script fills the text fields.');
  for (const [i, x] of data.donations.entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Add' }).first().click();
    const row = page.locator('table tbody tr').nth(i);
    await row.getByText('Select').first().click().catch(() => {});
    await page.getByText(x.category, { exact: true }).first().click().catch(() => log(`Choose category "${x.category}".`));
    const inputs = row.locator('input');
    const vals = [null, x.donorAccount, x.receiptNo, x.receiptDate, x.receiverAccount, x.amount];
    for (let k = 1; k < vals.length; k++) await typeInto(inputs.nth(k), vals[k]);
  }
  await ask('Check the donation rows in the window, then press Enter... ');
  await saveContinue();
}

if (steps.has('expenditure')) {
  const x = data.expenses || {};
  await go('/user-panel/expenditure');
  for (const g of ['Auto and Transportation Expenses', 'Household and Utility Expenses', 'Festival And Other Special Expenses', 'Tax, Charges, Etc. Paid']) {
    await page.getByText(g).first().click().catch(() => {});
  }
  const map = {
    food: 'Expenses for Food, Clothing and Other Essentials',
    accommodation: 'Accommodation Expense',
    transport: "Driver's Salary, Fuel and Maintenance",
    electricity: 'Electricity',
    education: 'Education Expenses',
    festival: 'Festival, Party, Events',
    travel: 'Domestic and Overseas Tour, Holiday, Etc.',
    philanthropy: 'Philanthropy, Etc',
    otherSpecial: 'Other Special Expenses',
    anyOther: 'Any Other Expenses',
    taxAtSource: 'Payment of Tax at Source & Advance Tax.',
    taxPaidLastYear: 'Payment of Tax, Surcharge or Other Amounts',
    loanInterest: 'Interest Payment of Personal Loan',
  };
  for (const [key, label] of Object.entries(map)) {
    if (!x[key]) continue;
    const row = page.locator(`xpath=//td[normalize-space(.)="${label}"]/ancestor::tr[1]`).first();
    const inputs = row.locator('input');
    await typeInto(inputs.nth(0), x[key].amount);
    if (x[key].comment) await typeInto(inputs.nth(1), x[key].comment);
  }
  await saveContinue();
  log('Expenses saved.');
}

if (steps.has('assets')) {
  await go('/user-panel/assets-and-liabilities');
  if (env.IMPORT_LAST_YEAR_ASSETS === 'true') {
    await page.getByRole('button', { name: 'Import and Autofill' }).click().catch(() => {});
    await page.waitForTimeout(2500);
  }
  log('Assets have many sections. Imported rows are a starting point: update every balance to 30 June,');
  log('remove last year\'s one-off items, add new purchases, bank rows and liabilities from your data file.');
  const a = data.assets || {};
  const cash = page.locator('xpath=//*[contains(normalize-space(.),"Cash in Hand Amount at the End of Income Year")]/following::input[1]').first();
  if (await cash.count()) await typeInto(cash, a.cashInHand);
  console.log('\nYour asset figures (enter or check each in the window):');
  console.table([
    ...(a.directorShares || []).map(x => ({ section: 'Director shares', item: x.company, value: x.value })),
    ...(a.land || []).map(x => ({ section: 'Land (own share)', item: x.description, value: x.costEnd })),
    ...(a.unitCertificates || []).map(x => ({ section: 'Units / shares', item: x.broker, value: x.cost })),
    ...(a.fdr || []).map(x => ({ section: 'FDR', item: x.bank, value: x.balance })),
    ...(a.dps || []).map(x => ({ section: 'DPS', item: x.bank, value: x.balance })),
    ...(a.vehicles || []).map(x => ({ section: 'Vehicle', item: x.regNo, value: x.cost })),
    ...(a.gold || []).map(x => ({ section: 'Gold', item: `${x.quantity} ${x.unit} (${x.acquisition})`, value: x.value })),
    ...(a.furniture || []).map(x => ({ section: 'Furniture', item: x.particulars, value: x.value })),
    ...(a.bankBalances || []).map(x => ({ section: 'Bank', item: x.bank, value: x.balance })),
    { section: 'Cash in hand', item: '', value: a.cashInHand },
    ...(data.liabilities || []).map(x => ({ section: 'Liability', item: x.lender, value: x.amountOwed })),
  ]);
  await ask('Finish the asset rows in the window and click Save Draft. Then press Enter... ');
  const diff = await page.locator('xpath=//td[normalize-space(.)="Difference"]/following::td[1]').innerText().catch(() => '?');
  log(`Portal Difference: ${diff}. If it is not near 0, find the real cause (npm run check). Do not cover it with figures you cannot prove.`);
}

if (steps.has('review')) {
  await go('/user-panel/tax-and-payment');
  const net = await page.locator('xpath=//td[normalize-space(.)="Net Payable"]/following::input[1]').inputValue().catch(() => '?');
  log(`Net payable on the portal: Tk ${net}`);
  await page.getByRole('button', { name: 'Return View' }).first().click().catch(() => {});
  log('Return View is open. Read it fully. When ready, YOU click Pay Now, then Proceed to online return and enter the OTP.');
}

await ask('Press Enter to close the browser (your draft stays saved on the portal)... ');
await ctx.close();
