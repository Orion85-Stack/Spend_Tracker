// Works out what a save changed, as readable audit log entries.
// Compares the stored workspace with the incoming one, so the log does not depend on the browser reporting changes.

export type Change = { field: string; from?: string; to?: string };
export type Entry = {
  action: "created" | "updated" | "deleted" | "restored";
  entity: "transaction" | "budget" | "account" | "label" | "commitment" | "settings" | "workspace";
  summary: string;
  changes: Change[];
};
type Row = Record<string, any>;
type Fields = Record<string, string>;

// Above this many like changes in one save (e.g. restoring a backup) they become one entry that lists each item.
const GROUP_ABOVE = 50;
const TYPE_LABEL: Record<string, string> = {
  expense: "Expense",
  income: "Income",
  savings: "Savings transfer",
  transfer: "Account transfer",
};

const list = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const text = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function amount(v: unknown, symbol: string) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  if (!Number.isFinite(n)) return text(v);
  const [whole, cents] = Math.abs(n).toFixed(2).split(".");
  return `${n < 0 ? "−" : ""}${symbol}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}.${cents}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthLabel = (m: string) => {
  const [y, mo] = m.split("-");
  return MONTHS[Number(mo) - 1] ? `${MONTHS[Number(mo) - 1]} ${y}` : m;
};

function compare(before: Fields, after: Fields): Change[] {
  return Object.keys(after)
    .filter((f) => (before[f] ?? "") !== after[f])
    .map((f) => ({ field: f, from: before[f] ?? "", to: after[f] }));
}
const filled = (fields: Fields, side: "from" | "to"): Change[] =>
  Object.entries(fields)
    .filter(([, v]) => v !== "")
    .map(([field, v]) => ({ field, [side]: v }));

function diffById<T extends Row>(
  before: T[],
  after: T[],
  describe: (row: T, side: "before" | "after") => Fields,
  title: (row: T, side: "before" | "after") => string,
  entity: Entry["entity"],
  noun: string,
): Entry[] {
  const old = new Map(before.map((r) => [text(r.id), r]));
  const next = new Map(after.map((r) => [text(r.id), r]));
  const out: Entry[] = [];
  for (const [id, row] of next) {
    const prev = old.get(id);
    if (!prev) {
      out.push({ action: "created", entity, summary: `Added ${noun} “${title(row, "after")}”`, changes: filled(describe(row, "after"), "to") });
    } else {
      const changes = compare(describe(prev, "before"), describe(row, "after"));
      if (changes.length) out.push({ action: "updated", entity, summary: `Edited ${noun} “${title(row, "after")}”`, changes });
    }
  }
  for (const [id, row] of old) {
    if (!next.has(id)) out.push({ action: "deleted", entity, summary: `Deleted ${noun} “${title(row, "before")}”`, changes: filled(describe(row, "before"), "from") });
  }
  return out;
}

function group(entries: Entry[]): Entry[] {
  return (["created", "updated", "deleted"] as const).flatMap((action) => {
    const same = entries.filter((e) => e.action === action);
    if (same.length <= GROUP_ABOVE) return same;
    const verb = { created: "Added", updated: "Edited", deleted: "Deleted" }[action];
    const show = (e: Entry, side: "from" | "to") =>
      e.changes.filter((c) => c[side]).map((c) => (action === "updated" ? `${c.field}: ${c[side]}` : c[side])).join(" · ");
    return [{
      action,
      entity: "transaction" as const,
      summary: `${verb} ${plural(same.length, "transaction")} in one save`,
      changes: same.map((e) => ({
        field: e.summary.match(/“(.*)”/s)?.[1] ?? "Transaction",
        ...(action === "created" ? {} : { from: show(e, "from") }),
        ...(action === "deleted" ? {} : { to: show(e, "to") }),
      })),
    }];
  });
}

// Labels have no id. A save keeps their order, so a changed name in the same position is a rename.
function findRenames(before: Row[], after: Row[]) {
  const renames = new Map<string, string>();
  if (after.length < before.length) return renames;
  const oldNames = new Set(before.map((c) => c.name));
  const newNames = new Set(after.map((c) => c.name));
  before.forEach((c, i) => {
    const name = after[i]?.name;
    if (name !== c.name && !newNames.has(c.name) && !oldNames.has(name)) renames.set(c.name, name);
  });
  return renames;
}

// A savings account is stored twice (as a savings account and as its linked bank account); treat it as one.
function accountRows(data: Row): Row[] {
  const savings = list(data.accounts);
  const banks = list(data.bankAccounts);
  const linked = new Set(banks.map((b) => b.savingsAccountId).filter(Boolean));
  return [
    ...banks.map((b) => ({ ...b, rate: savings.find((s) => s.id === b.savingsAccountId)?.rate })),
    ...savings
      .filter((s) => !linked.has(s.id))
      .map((s) => ({ ...s, id: s.bankAccountId || `bank-linked-${s.id}`, openingBalance: s.opening })),
  ];
}

export function diffWorkspace(before: Row, after: Row): Entry[] {
  const data = { before, after };
  const symbol = { before: text(before.settings?.symbol) || "R", after: text(after.settings?.symbol) || "R" };
  const banks = { before: list(before.bankAccounts), after: list(after.bankAccounts) };
  const bankName = (id: unknown, side: "before" | "after") => {
    const other = side === "before" ? "after" : "before";
    const match = (s: "before" | "after") => banks[s].find((b) => b.id === id)?.name;
    return text(match(side) ?? match(other));
  };
  const cats = { before: list(before.categories), after: list(after.categories) };
  const renames = findRenames(cats.before, cats.after);
  const label = (name: unknown) => text(renames.get(name as string) ?? name);
  const out: Entry[] = [];

  // Transactions. Renames of labels and accounts cascade to transactions; they are logged once, at the source.
  const savingsRenames = new Map<string, string>();
  for (const s of list(before.accounts)) {
    const now = list(after.accounts).find((x) => x.id === s.id);
    if (now && now.name !== s.name) savingsRenames.set(s.name, now.name);
  }
  // Accounts are compared by id so that renaming one does not look like an edit to all of its transactions.
  const bankId = (t: Row, side: "before" | "after") =>
    t.bankAccount || banks[side].find((b) => b.name === t.account)?.id || banks[side][0]?.id;
  const txTitle = (t: Row) => text(t.description) || "Untitled";
  const txFields = (t: Row, side: "before" | "after"): Fields => ({
    Date: text(t.date),
    Description: text(t.description),
    Amount: amount(t.amount, symbol.after),
    "Original amount": t.foreign ? `${text(t.foreign.currency)} ${text(t.foreign.amount)}` : "",
    "Reference exchange rate": t.foreign?.rate ? `${text(t.foreign.rate)} (${text(t.foreign.rateDate)})` : "",
    Type: TYPE_LABEL[t.type] ?? text(t.type),
    Category: side === "before" ? label(t.category) : text(t.category),
    "Bank account": bankName(bankId(t, side), "after"),
    "To account":
      t.type === "transfer"
        ? bankName(t.toBankAccount, "after")
        : t.type === "savings"
          ? text(side === "before" ? savingsRenames.get(t.account) ?? t.account : t.account)
          : "",
    Note: text(t.notes),
  });
  out.push(...group(diffById(list(before.transactions), list(after.transactions), txFields, txTitle, "transaction", "transaction")));

  // Budgets: one entry per month. A missing budget and a zero budget mean the same thing.
  const months = new Set([...Object.keys(before.budgets ?? {}), ...Object.keys(after.budgets ?? {})]);
  for (const month of [...months].sort()) {
    const old: Record<string, number> = {};
    for (const [name, v] of Object.entries(before.budgets?.[month] ?? {})) old[label(name)] = Number(v) || 0;
    const now = (after.budgets?.[month] ?? {}) as Record<string, unknown>;
    const changes = [...new Set([...Object.keys(old), ...Object.keys(now)])]
      .filter((name) => (old[name] || 0) !== (Number(now[name]) || 0))
      .sort()
      .map((name) => ({
        field: name,
        from: old[name] ? amount(old[name], symbol.after) : "Not set",
        to: Number(now[name]) ? amount(now[name], symbol.after) : "Not set",
      }));
    if (changes.length) {
      out.push({ action: "updated", entity: "budget", summary: `Changed ${plural(changes.length, "budget amount")} for ${monthLabel(month)}`, changes });
    }
  }

  // Bank, savings and investment accounts.
  out.push(
    ...diffById(
      accountRows(before),
      accountRows(after),
      (a) => ({
        Name: text(a.name),
        Type: text(a.type) || "Current",
        "Bank / institution": text(a.institution),
        "Opening balance": amount(a.openingBalance, symbol.after),
        "Balance as of": text(a.openingDate),
        "Estimated annual return": Number(a.rate) ? `${Number(a.rate)}%` : "",
      }),
      (a) => text(a.name) || "Unnamed",
      "account",
      "account",
    ),
  );

  // Labels, keyed by name with renames resolved.
  const withId = (rows: Row[], rename: boolean) => rows.map((c) => ({ ...c, id: rename ? label(c.name) : text(c.name) }));
  out.push(
    ...diffById(
      withId(cats.before, true),
      withId(cats.after, false),
      (c: Row) => ({
        Name: text(c.name),
        "Main grouping": text(c.group),
        Type: TYPE_LABEL[c.type] ?? text(c.type),
        Status: c.active === false ? "Archived" : "Active",
      }),
      (c: Row) => text(c.name),
      "label",
      "label",
    ),
  );

  // Upcoming commitments.
  out.push(
    ...diffById(
      list(before.obligations),
      list(after.obligations),
      (o) => ({
        Description: text(o.name),
        Amount: amount(o.amount, symbol.after),
        "Due date": text(o.due),
        "Paid from": o.bankAccount ? bankName(o.bankAccount, "after") : "",
      }),
      (o) => text(o.name),
      "commitment",
      "commitment",
    ),
  );

  // Settings. Which page, month or report is open is saved too, but is not a change worth logging.
  const settings = (d: Row): Fields => ({
    Currency: text(d.settings?.currency),
    "Financial year first day": text(d.settings?.financialYearStart).slice(5),
    "Financial year last day": text(d.settings?.financialYearEnd).slice(5),
    "Balance should last until": text(d.targetDate),
  });
  const changed = compare(settings(data.before), settings(data.after));
  if (changed.length) {
    out.push({ action: "updated", entity: "settings", summary: `Changed ${changed.map((c) => c.field.toLowerCase()).join(", ")}`, changes: changed });
  }
  return out;
}

// Never throws: a save must not fail because its description could not be worked out.
export function describeSave(before: Row | null, after: Row, restored = false): Entry[] {
  if (!before) {
    return [{ action: "created", entity: "workspace", summary: `Created the workspace with ${plural(list(after.transactions).length, "transaction")}`, changes: [] }];
  }
  let entries: Entry[];
  try {
    entries = diffWorkspace(before, after);
  } catch (error) {
    console.error("Could not describe a save for the audit log", error);
    entries = [{ action: "updated", entity: "workspace", summary: "Saved changes that could not be itemised", changes: [] }];
  }
  if (restored) {
    entries.unshift({ action: "restored", entity: "workspace", summary: `Restored a backup with ${plural(list(after.transactions).length, "transaction")}`, changes: [] });
  }
  return entries;
}
