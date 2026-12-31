# Working on Spendwell

- **Keep the guide current.** Every change that users can see must update the matching entry in `public/guide.js` and add a plain-language entry at the top of `src/changelog.json` (`date`, `title`, `by`). A new tab needs a new `guide.js` entry keyed by its `data-page`.
- Cards use `.card-head` with an `h2` title and a `small` description. The Guide reads these from the live screens, so keep both meaningful.
- **Keep the audit log complete.** `src/audit-diff.ts` compares each save with the stored data. When you add a field or collection to the workspace state, add it there too.
- `public/changelog.js` and `public/auth.js` are build output. Do not edit or commit them.
