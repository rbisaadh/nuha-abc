# Contributing

Thanks for helping Bangladeshi taxpayers file with confidence.

## Ways to help
- **Rules updates** - after each budget/Finance Act, update `autofill/src/rules.js`, `docs/RULES_AY2026-27.md` (or add a new year file) and `skill/.../references/rules-*.md`. Include a source link (NBR, Finance Act, Big-4 summary, national newspaper).
- **Portal changes** - fix selectors in `autofill/src/fill.js`. Describe the page and attach a screenshot **with all personal data removed**.
- **Skill improvements** - new FAQ answers, clearer interview questions, Bangla translations.
- **Docs** - corrections, examples, translations.

## Ground rules
- **Never commit personal data**: TIN, NID, names, account numbers, real returns, screenshots of a logged-in account.
- Keep the honesty principle: tools may explain and warn about gaps, but must not generate figures to hide them.
- Scripts must never click Pay Now, Proceed to online return or Submit.

## Workflow
1. Fork, create a branch: `git checkout -b fix/rebate-rate-2027`
2. Make changes; run `npm run check:example` (in `autofill/`) and confirm the Difference is still 0.
3. Open a pull request describing what changed and the source.

## Reporting issues
Open an issue with: assessment year, the page/step, what you expected, what happened, and a redacted screenshot.
