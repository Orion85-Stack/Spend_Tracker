// Instructions shown on the Guide screen, one entry per tab (the key is the tab's data-page).
// Update the matching entry whenever a screen changes. The "On this screen" lists are not written here:
// the Guide reads them from the live screens, and it also adds a section for any tab missing below.
window.SPENDWELL_GUIDE = {
  dashboard: {
    intro: 'See where you stand today and how much you can spend each day.',
    tasks: [
      ['Work out what you can spend each day', ['Set an opening balance for every Current and Cash account in Settings.', 'Under Daily spending guide, choose the date your balance should last until.', 'Read Available per day. Commitments due before that date are already taken off.']],
      ['Look at another month', ['Pick a month at the top right. The spending, income and budget figures follow it.', 'To see an earlier financial year, change Financial year period at the top of the screen.']],
    ],
    tips: ['Savings and investment accounts are shown separately and never count as spendable cash.'],
  },
  transactions: {
    intro: 'Record money coming in and going out, move money between accounts, and find anything you have entered.',
    tasks: [
      ['Add income or spending', ['Choose the date, type and bank account.', 'Enter a description, category and amount. Always enter the amount as a positive number.', 'Select Save transaction.']],
      ['Add a transaction in a foreign currency', ['Under Add transaction, choose the Currency you paid or were paid in and enter the amount in that currency.', 'The amount in your own currency is filled in using the reference exchange rate for the transaction date.', 'If your bank statement shows a different amount, type over it. That is the amount used in your balances and reports.', 'If the statement arrives later, select Edit on the transaction and change the amount then.']],
      ['Move money between your accounts', ['Use Transfer between accounts.', 'Choose the account the money leaves and the account it goes to, then select Save transfer.', 'Both balances change. Your income and expenses do not.']],
      ['Correct or remove a transaction', ['Find it in the list and select Edit, or Delete to remove it. Delete takes effect immediately.', 'The Audit log keeps the previous details.']],
      ['Find and export transactions', ['Search by description or note, or filter by category, bank account, type or month.', 'Select Export CSV to download every transaction in the selected financial year. Filters do not affect the export.', 'Foreign transactions also include their original currency and amount.']],
    ],
    tips: ['Banks add their own margin to exchange rates, so a card purchase usually costs a little more than the converted amount.', 'The list only shows the financial year selected at the top of the screen. If something seems to be missing, check that first.'],
  },
  budget: {
    intro: 'Set a monthly amount for each category and compare it with what actually happened.',
    tasks: [
      ['Set a budget', ['Pick the month.', 'Type an amount beside each category.', 'Select Save monthly budgets. Nothing is saved until you do.']],
      ['Let the app suggest an amount', ['Select Suggest budget amount beside a category to fill in its average for the previous three months.', 'Change it if you need to, then save.']],
    ],
    tips: ['Each month has its own budget, so set amounts again when a new month starts.'],
  },
  graphs: {
    intro: 'Spot patterns in your spending, income and savings.',
    tasks: [
      ['Explore a month', ['Pick a month at the top right. The charts redraw for it.', 'Compare Spending pace with last month to see whether you are ahead or behind.']],
    ],
    tips: ['Budget vs actual needs budgets for the selected month.'],
  },
  reports: {
    intro: 'Read your profit & loss: income less operating expenses, with debt and savings shown separately below.',
    tasks: [
      ['Run a report', ['Choose the date to report through.', 'Switch between Month to date and Financial year to date.']],
      ['Read the columns', ['Variance compares actual with budget. Green is favourable.', 'Month to date also compares with the prior month. Both views compare with the prior year.']],
    ],
    tips: ['Budgets are reduced in proportion to the days covered when a month is not complete.'],
  },
  savings: {
    intro: 'Track savings and investment balances and what you add to them.',
    tasks: [
      ['Add a savings or investment account', ['Select Add account.', 'Enter its name, bank, type, starting balance and the date of that balance.', 'Select Save account. It also appears under Bank accounts in Settings.']],
      ['Record a contribution', ['Go to Transactions and use Transfer between accounts, with the savings account as the destination.']],
      ['Change or remove an account', ['Select Edit on the account. Remove is inside that window.']],
    ],
  },
  settings: {
    intro: 'Set up your accounts, financial year, bills and categories, and keep a backup.',
    tasks: [
      ['Set up a bank account', ['Under Bank accounts, select Add bank account, or Edit on an existing one.', 'Enter the opening balance and its date. Transactions from that date onwards adjust the balance.']],
      ['Reserve money for a bill', ['Under Upcoming commitments, enter the description, amount and due date.', 'Choose the account that pays it and select Add commitment.']],
      ['Manage labels', ['Select Add label to create a category, or edit the table directly and select Save labels.', 'Renaming a label updates its transactions and budgets. Archive a label to stop using it without losing history.']],
      ['Change currency or financial year', ['Choose the currency and the first and last day of your financial year, then select Save settings.', 'Changing currency changes the symbol only. Amounts are not converted.']],
      ['Back up and restore', ['Select Download backup to keep a copy of your data.', 'Restore backup replaces your current data with the file. Download a fresh backup first.']],
    ],
  },
  guide: {
    intro: 'Learn how each screen works and see what is new.',
    tasks: [
      ['Get help with a screen', ['Open its section below for step-by-step instructions, then use the button to go there.']],
    ],
  },
  audit: {
    intro: 'See every change to your data, when it was made and by whom, and every update to the app.',
    tasks: [
      ['Check what changed', ['Under Your data, search or filter by what changed and how.', 'Open an entry’s details to see the values before and after.']],
      ['See updates to the app', ['Switch to App updates.']],
      ['Keep a copy', ['Select Export CSV to download every entry that matches your filters.']],
    ],
    tips: ['Entries cannot be edited or deleted in the app. The log starts from when this feature was added, so earlier changes are not listed.', 'Changes made within about a second of each other are saved together, so only the end result is logged.'],
  },
};
