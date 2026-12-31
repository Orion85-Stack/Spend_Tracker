# Spendwell

A local-first personal budget and finance tracker seeded from the **Data** tab of `Budget sheets.xlsx`.

## Open the app

Visit the deployed site and sign in (or create an account). Your transactions, categories, budgets, accounts and settings are saved to your account in a Netlify Database and load on any device you sign in on. Changes save automatically; the status next to your avatar shows when everything is saved. If you used the app before accounts existed, the data saved in that browser is copied into your account the first time you sign in there.

**Settings → Download backup** still saves a portable JSON copy, and **Restore backup** loads one into your account.

### Project layout

- `public/` — the app (`index.html`) and seed data.
- `src/auth.js` — sign-in screens and cloud sync, bundled to `public/auth.js` at build time.
- `netlify/functions/state.mts` — the `/api/state` endpoint that loads and saves the signed-in user's data.
- `netlify/functions/audit.mts` — the read-only `/api/audit` endpoint behind the Audit log tab.
- `src/audit-diff.ts` — compares each save with the stored data to write the audit log.
- `public/guide.js` — instructions shown on the Guide tab.
- `src/changelog.json` — app updates; `scripts/build-changelog.mjs` adds any commit without an entry at build time.
- `db/schema.ts` — database schema; migrations live in `netlify/database/migrations/`.

## Included

- 621 transactions imported from the workbook's first tab, with the date, description, amount, and subcategory preserved.
- Dashboard with monthly income, expense, category budget progress, recent transactions, and a daily cash allowance through a chosen date.
- A list of upcoming commitments (such as rent or debt payments) deducted from the cash allowance when due before the target date.
- Transaction entry and search, transfers between any tracked bank, savings, and investment accounts, CSV export, editable income/expense/savings categories, and monthly category budgets. Account transfers update both balances and stay outside income, expenses, and profit & loss.
- MTD and YTD profit-and-loss views with actual, budget, favourable variance, and matching prior-year periods. The MTD view also shows the prior month and the variance against it.
- Configurable recurring financial year dates and a shared financial-year selector for available history. Reports, transaction history, Overview activity, savings movements, and month-based views follow the selected year; financial-year reports prorate partial-month budgets and compare matching prior-year dates.
- Graphs for spending by category, month-to-month inflows/outflows, and daily spending.
- Bank accounts include a bank or institution field and account type; the institution appears in account selectors, transaction history, and CSV exports.
- Savings and investment account balances, contributions, and transfers from the current account. Accounts added in Savings & investments are linked into Settings → Bank accounts with the same bank, type, and starting balance.
- A how-to guide with instructions for each tab. Its lists of what is on each screen are read from the live screens, and its updates come from the changelog and git history.
- An audit log of every change to the signed-in user's data (what, when, by whom, before and after) and of updates to the app, with search, filters and CSV export.

## Workbook assumptions

- The app imports only the first worksheet, `Data`. Other tabs are not used as additional sources.
- Workbook dates run from 20 February to 17 July 2026. The app begins in the latest imported month, July 2026.
- The workbook has no opening bank-account balances or budget amounts. Add each bank account, its type label (Current, Savings, Investment, Cash, or Other), and opening balance in Settings, then enter budgets before using those views as live measures. Transaction entries are assigned to one bank account and adjust its running balance; the dashboard combines Current and Cash accounts for daily spending, while Savings and Investment accounts remain outside spendable cash.
- The workbook's `Main Category` determines whether an ordinary transaction is income or expense. `Debt Payment` remains an expense. `Savings Pmt` and `Investment` are treated as transfers: they reduce current cash and add to the imported savings pool, while staying out of P&L expenses. The source does not identify a destination savings account for those transfers.
- Currency defaults to South African rand (ZAR), based on the workbook context. Change it in Settings if needed.
- The balance date is the start of that date; transactions dated on or after it adjust the balance.

## Design notes from research

The tracker keeps income, spending, and savings allocations visible by category; offers regular category budgets and a cash-flow allowance; and includes savings in the same view as day-to-day spending. These choices follow the CFPB's spending-tracker guidance to record income and spending by category, then bring the results into a budget, and its recommendation to include regular savings contributions in a monthly budget.

- [CFPB: Assess your spending](https://www.consumerfinance.gov/owning-a-home/prepare/assess-your-spending/)
- [CFPB: Your Money, Your Goals toolkit — spending tracker](https://files.consumerfinance.gov/f/documents/cfpb_your-money-your-goals_financial-empowerment_toolkit.pdf#page=83)
