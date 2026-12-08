// Offline check: estimates tax and the wealth-statement Difference from your data file.
// It never changes your figures. A non-zero Difference means something is missing or wrong:
// find the real cause (see docs/WEALTH_STATEMENT.md). Do not pick numbers just to make it zero.
import 'dotenv/config';
import fs from 'node:fs';
import { RULES, slabTax } from './rules.js';

const file = process.argv[2] || process.env.RETURN_DATA || './data/return.json';
if (!fs.existsSync(file)) {
  console.error(`Data file not found: ${file}\nCopy data/return.example.json to data/return.json and fill in your real figures.`);
  process.exit(1);
}
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const sum = (arr, k) => (arr || []).reduce((s, x) => s + (Number(x[k]) || 0), 0);
const fmt = n => Math.round(n).toLocaleString('en-IN');

// Income
const e = d.employment || {};
const salary = ['basic', 'houseRent', 'medical', 'conveyance', 'festivalBonus'].reduce((s, k) => s + (Number(e[k]) || 0), 0);
const exempt = Math.min(salary * RULES.salaryExemptFraction, RULES.salaryExemptMax);
const salaryTaxable = salary - exempt;
const interest = sum(d.financialIncome, 'grossInterest');
const tds = sum(d.financialIncome, 'tds');
const donation = sum(d.donations, 'amount');
const taxable = salaryTaxable + interest - donation;

// Rebate
const r = d.rebate || {};
const dpsPaid = Math.min(sum(r.dps, 'deposit'), RULES.dpsAnnualCap);
const eligible = dpsPaid + sum(r.mutualFund, 'amount') + (r.lifeInsurance || 0) + (r.listedShares || 0) + (r.zakatFund || 0);
const gross = slabTax(taxable);
const rebate = Math.min(eligible * RULES.rebateRateOnInvestment, taxable * RULES.rebateCapOfTaxable);
const payable = gross > 0 ? Math.max(gross - rebate, RULES.minimumTax) : 0;
const net = payable - tds;

// Wealth statement
const ex = d.expenses || {};
const expenses = Object.values(ex).reduce((s, x) => s + (Number(x?.amount) || 0), 0);
const w = d.wealth || {};
const sources = salary + interest - donation + sum(w.otherReceipts, 'amount');
const outflow = expenses + sum(w.otherOutflows, 'amount');
// Mirrors the portal: income shown (after donation) + exempt income + receipts - IT-10BB expenses - other outflows
const expected = (w.openingNetWealth || 0) + sources - outflow;
const a = d.assets || {};
const assets =
  sum(a.directorShares, 'value') + sum(a.land, 'costEnd') + sum(a.unitCertificates, 'cost') +
  sum(a.fdr, 'balance') + sum(a.dps, 'balance') + sum(a.vehicles, 'cost') + sum(a.gold, 'value') +
  sum(a.furniture, 'value') + sum(a.bankBalances, 'balance') + (a.cashInHand || 0) + sum(a.loansGiven, 'amount');
const liabilities = sum(d.liabilities, 'amountOwed');
const diff = expected - (assets - liabilities);

console.log(`\nAY ${RULES.year} estimate (the portal's calculation is final)\n`);
console.table({
  'Total salary': fmt(salary), 'Exempt salary': fmt(exempt), 'Interest income': fmt(interest),
  'Approved donations': fmt(donation), 'Taxable income': fmt(taxable), 'Gross tax': fmt(gross),
  'Rebate': fmt(rebate), 'Tax payable': fmt(payable), 'TDS credit': fmt(tds), 'Net to pay': fmt(net),
});
console.table({
  'Opening net wealth': fmt(w.openingNetWealth || 0), 'Sources (income + receipts)': fmt(sources),
  'Expenses + outflows': fmt(outflow), 'Expected net wealth': fmt(expected),
  'Assets listed': fmt(assets), 'Liabilities': fmt(liabilities), 'Difference': fmt(diff),
});

if (Math.abs(diff) > 1000) {
  console.log(diff > 0
    ? `\nAssets are Tk ${fmt(diff)} LOWER than your income explains. Check: missing assets (bank balances, reinvested interest), expenses not recorded, TDS not in expenses, or an overstated opening figure from last year.`
    : `\nAssets are Tk ${fmt(-diff)} HIGHER than your income explains. This is the risky direction: NBR can treat it as undisclosed income. Check for missing sources (documented gifts, loans received, asset sales) and that every balance is real.`);
  console.log('Fix the real cause. Covering a gap with figures you cannot prove can lead to tax, penalty and confusion in later years. Talk to a tax practitioner if unsure.\n');
} else {
  console.log('\nThe statement roughly balances.\n');
}
if (eligible * RULES.rebateRateOnInvestment < taxable * RULES.rebateCapOfTaxable) {
  const more = (taxable * RULES.rebateCapOfTaxable) / RULES.rebateRateOnInvestment - eligible;
  console.log(`Tip: about Tk ${fmt(more)} more eligible investment in the income year would give the full rebate.`);
}
