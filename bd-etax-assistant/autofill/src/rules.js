// Estimates for AY 2026-27. The portal's own computation is final.
export const RULES = {
  year: '2026-2027',
  slabs: [
    [400000, 0],
    [300000, 0.10],
    [400000, 0.15],
    [500000, 0.20],
    [2000000, 0.25],
    [Infinity, 0.30],
  ],
  salaryExemptMax: 500000,
  salaryExemptFraction: 1 / 3,
  rebateRateOnInvestment: 0.10,
  rebateCapOfTaxable: 0.03,
  dpsAnnualCap: 120000,
  minimumTax: 5000,
};

export function slabTax(income, slabs = RULES.slabs) {
  let left = Math.max(0, income), tax = 0;
  for (const [width, rate] of slabs) {
    const part = Math.min(left, width);
    tax += part * rate;
    left -= part;
    if (left <= 0) break;
  }
  return Math.round(tax);
}
