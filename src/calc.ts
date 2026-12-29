import type { Data, Day, Flow, Goal, GoalEntry, Method, Month, Recurring, Transaction } from './types'

// Dates ---------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0')
export const localToday = (now = new Date()): Day =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
export const monthOf = (d: Day): Month => d.slice(0, 7)
export const yearOf = (d: Day | Month) => Number(d.slice(0, 4))
export const daysInMonth = (m: Month) => new Date(Date.UTC(yearOf(m), Number(m.slice(5, 7)), 0)).getUTCDate()
export const lastDay = (m: Month): Day => `${m}-${pad(daysInMonth(m))}`

export function shiftMonth(m: Month, by: number): Month {
  const total = yearOf(m) * 12 + Number(m.slice(5, 7)) - 1 + by
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}
/** Same rule as Postgres: the 31st lands on the last day of shorter months. */
export function addMonths(d: Day, by: number): Day {
  const m = shiftMonth(monthOf(d), by)
  return `${m}-${pad(Math.min(Number(d.slice(8)), daysInMonth(m)))}`
}
export function addDays(d: Day, by: number): Day {
  return new Date(Date.parse(d) + by * 86_400_000).toISOString().slice(0, 10)
}
export const daysBetween = (a: Day, b: Day) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
export const monthsBetween = (a: Month, b: Month) =>
  (yearOf(b) - yearOf(a)) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7))
export const monthsOfYear = (y: number): Month[] => Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`)

const sum = <T>(items: T[], f: (t: T) => number) => Math.round(items.reduce((s, t) => s + f(t), 0) * 100) / 100

// What is still to come ------------------------------------------------------

export type Upcoming = {
  key: string; date: Day; kind: Flow; amount: number; category_id: string; name: string
  paid_by: string | null; planned?: Transaction; recurring?: Recurring; nth?: number
}

/** Planned items and future recurring dates up to `until`, soonest first. Overdue planned items are included. */
export function upcoming(data: Data, until: Day): Upcoming[] {
  const out: Upcoming[] = data.transactions
    .filter((t) => t.planned && t.date <= until)
    .map((t) => ({ key: t.id, date: t.date, kind: t.kind, amount: t.amount, category_id: t.category_id, name: t.note, paid_by: t.paid_by, planned: t }))
  for (const r of data.recurring) {
    if (!r.active) continue
    for (let n = r.posted; r.occurrences === null || n < r.occurrences; n++) {
      const date = addMonths(r.start_date, n * r.every_months)
      if (date > until) break
      out.push({ key: `${r.id}:${n}`, date, kind: r.kind, amount: r.amount, category_id: r.category_id, name: r.name, paid_by: r.paid_by, recurring: r, nth: n + 1 })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
}

// Months and years -----------------------------------------------------------

/** `income` and `expense` include money moved out of and into goals; `fromGoals` and `toGoals` say how much of them that is. */
export type MonthTotals = { month: Month; income: number; expense: number; incomeToCome: number; expenseToCome: number; toGoals: number; fromGoals: number }

/** Money put into a goal is an expense, but it is still yours, so it counts as saved. Taking it out reverses that. */
export const savedIn = (m: Pick<MonthTotals, 'income' | 'expense' | 'toGoals' | 'fromGoals'>) => m.income - m.expense + m.toGoals - m.fromGoals

/** Overdue planned items count in the current month, because that is when they'd now be paid. */
export function monthTotals(data: Data, months: Month[], today: Day): MonthTotals[] {
  const rows = new Map(months.map((m) => [m, { month: m, income: 0, expense: 0, incomeToCome: 0, expenseToCome: 0, toGoals: 0, fromGoals: 0 }]))
  for (const t of data.transactions) {
    if (!t.planned) { const r = rows.get(monthOf(t.date)); if (r) r[t.kind] += t.amount }
  }
  for (const e of data.goal_entries) {
    const r = rows.get(monthOf(e.date))
    if (!r) continue
    if (e.amount > 0) { r.expense += e.amount; r.toGoals += e.amount } else { r.income -= e.amount; r.fromGoals -= e.amount }
  }
  for (const u of upcoming(data, lastDay(months[months.length - 1]))) {
    const r = rows.get(monthOf(u.date < today ? today : u.date))
    if (r) r[u.kind === 'income' ? 'incomeToCome' : 'expenseToCome'] += u.amount
  }
  return [...rows.values()]
}

export type MonthView = MonthTotals & { target: number; free: number; perDay: number; daysLeft: number }

/** The headline: everything coming in, minus everything going out, minus what you want to save. */
export function monthView(data: Data, month: Month, today: Day): MonthView {
  const [t] = monthTotals(data, [month], today)
  // Money already moved into goals this month counts towards the target, so it isn't held back twice.
  const target = month >= monthOf(today) ? Math.max(0, data.household.monthly_savings_target - Math.max(0, t.toGoals - t.fromGoals)) : 0
  const free = Math.round((t.income + t.incomeToCome - t.expense - t.expenseToCome - target) * 100) / 100
  const daysLeft = month === monthOf(today) ? daysBetween(today, lastDay(month)) + 1 : month > monthOf(today) ? daysInMonth(month) : 0
  return { ...t, target, free, daysLeft, perDay: daysLeft && free > 0 ? free / daysLeft : 0 }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** Full past months that have any records, newest first, at most `max`. */
export function pastMonths(data: Data, before: Month, max: number): Month[] {
  const seen = new Set(data.transactions.filter((t) => !t.planned).map((t) => monthOf(t.date)))
  return Array.from({ length: max }, (_, i) => shiftMonth(before, -1 - i)).filter((m) => seen.has(m))
}

/** Typical month of day-to-day spending: everything that isn't a recurring bill. Null without a full month of history. */
export function everydaySpending(data: Data, today: Day): number | null {
  const months = pastMonths(data, monthOf(today), 3)
  if (!months.length) return null
  return median(months.map((m) => sum(data.transactions.filter((t) => t.kind === 'expense' && !t.planned && !t.recurring_id && monthOf(t.date) === m), (t) => t.amount)))
}

export type YearView = {
  year: number; months: MonthTotals[]; income: number; expense: number; saved: number; toGoals: number; rate: number | null
  projected: { income: number; expense: number; saved: number; everyday: number | null } | null
}

export function yearView(data: Data, year: number, today: Day): YearView {
  const months = monthTotals(data, monthsOfYear(year), today)
  const income = sum(months, (m) => m.income), expense = sum(months, (m) => m.expense)
  const saved = sum(months, savedIn), earned = income - sum(months, (m) => m.fromGoals)
  const view = { year, months, income, expense, saved, toGoals: sum(months, (m) => m.toGoals - m.fromGoals), rate: earned > 0 ? saved / earned : null }
  if (year < yearOf(today)) return { ...view, projected: null }
  const everyday = everydaySpending(data, today)
  let guess = 0
  if (everyday !== null) {
    const now = monthOf(today)
    for (const { month } of months) {
      if (month > now) guess += everyday
      else if (month === now) guess += Math.max(0, everyday - sum(data.transactions.filter((t) => t.kind === 'expense' && !t.planned && !t.recurring_id && monthOf(t.date) === now), (t) => t.amount))
    }
  }
  const pIncome = income + sum(months, (m) => m.incomeToCome)
  const pExpense = expense + sum(months, (m) => m.expenseToCome) + guess
  return { ...view, projected: { income: pIncome, expense: pExpense, saved: pIncome - pExpense + view.toGoals, everyday } }
}

// Categories and people ------------------------------------------------------

export type CategorySpend = { category_id: string; spent: number; toCome: number; budget: number | null; usual: number | null }

export function categorySpend(data: Data, month: Month, today: Day): CategorySpend[] {
  const past = pastMonths(data, month, 3)
  const soon = month >= monthOf(today) ? upcoming(data, lastDay(month)).filter((u) => monthOf(u.date < today ? today : u.date) === month) : []
  return data.categories.filter((c) => c.kind === 'expense').map((c) => {
    const mine = data.transactions.filter((t) => t.category_id === c.id && !t.planned)
    return {
      category_id: c.id,
      spent: sum(mine.filter((t) => monthOf(t.date) === month), (t) => t.amount),
      toCome: sum(soon.filter((u) => u.category_id === c.id), (u) => u.amount),
      budget: c.monthly_budget,
      usual: past.length ? sum(mine.filter((t) => past.includes(monthOf(t.date))), (t) => t.amount) / past.length : null,
    }
  }).filter((c) => c.spent || c.toCome || c.budget).sort((a, b) => b.spent + b.toCome - a.spent - a.toCome)
}

export function spendByPerson(data: Data, month: Month): { user_id: string | null; spent: number }[] {
  const people = [...data.members.map((m) => m.user_id), null]
  return people.map((user_id) => ({
    user_id,
    spent: sum(data.transactions.filter((t) => !t.planned && t.kind === 'expense' && t.paid_by === user_id && monthOf(t.date) === month), (t) => t.amount)
      + sum(data.goal_entries.filter((e) => e.amount > 0 && e.created_by === user_id && monthOf(e.date) === month), (e) => e.amount),
  }))
}

export function spendByMethod(data: Data, month: Month): { method: Method; spent: number }[] {
  const by = Map.groupBy(data.transactions.filter((t) => !t.planned && t.kind === 'expense' && monthOf(t.date) === month), (t) => t.method)
  return [...by].map(([method, items]) => ({ method, spent: sum(items, (t) => t.amount) })).sort((a, b) => b.spent - a.spent)
}

// Goals ----------------------------------------------------------------------

export type GoalView = { goal: Goal; saved: number; left: number; monthsLeft: number | null; perMonth: number | null; pace: number; eta: Month | null }

export function goalView(goal: Goal, entries: GoalEntry[], today: Day): GoalView {
  const mine = entries.filter((e) => e.goal_id === goal.id)
  const saved = sum(mine, (e) => e.amount)
  const left = Math.max(0, goal.target - saved)
  const monthsLeft = goal.target_date ? Math.max(0, monthsBetween(monthOf(today), monthOf(goal.target_date))) : null
  // Pace: average monthly amount over the last three months, or since the first deposit if that is more recent.
  const since = addMonths(today, -3)
  const recent = mine.filter((e) => e.date > since)
  const first = mine.reduce<Day | null>((a, e) => (a === null || e.date < a ? e.date : a), null)
  const span = first && first > since ? Math.min(3, monthsBetween(monthOf(first), monthOf(today)) + 1) : 3
  const pace = Math.max(0, sum(recent, (e) => e.amount) / span)
  return {
    goal, saved, left, monthsLeft, pace,
    perMonth: monthsLeft === null || !left ? null : left / Math.max(1, monthsLeft),
    eta: left && pace > 0 && left / pace < 600 ? shiftMonth(monthOf(today), Math.ceil(left / pace)) : null,
  }
}

// Tips -----------------------------------------------------------------------

export type Tip =
  | { type: 'over'; category_id: string; amount: number }
  | { type: 'pace'; category_id: string; amount: number }
  | { type: 'usual'; category_id: string; amount: number }
  | { type: 'bigBills'; amount: number; count: number; by: Day; perMonth: number }
  | { type: 'goals'; needed: number; saving: number }
  | { type: 'subscriptions'; amount: number; count: number }
  | { type: 'trim'; category_id: string; amount: number }
  | { type: 'streak'; months: number }

const FLEXIBLE = ['eating_out', 'fun', 'clothing', 'personal', 'gifts', 'travel']

/** Advice for right now, most urgent first. Every number comes from the couple's own records. */
export function tips(data: Data, today: Day): Tip[] {
  const out: Tip[] = []
  const month = monthOf(today), day = Number(today.slice(8)), dim = daysInMonth(month)
  const spend = categorySpend(data, month, today)
  for (const c of spend) {
    const total = c.spent + c.toCome
    if (c.budget && total > c.budget) out.push({ type: 'over', category_id: c.category_id, amount: total - c.budget })
    else if (c.budget && day >= 7 && day <= dim - 3) {
      // Only day-to-day purchases extrapolate; a bill paid on the 1st doesn't repeat by the 30th.
      const everyday = sum(data.transactions.filter((t) => t.category_id === c.category_id && !t.planned && !t.recurring_id && monthOf(t.date) === month), (t) => t.amount)
      const heading = total + (everyday / day) * (dim - day)
      if (heading > c.budget * 1.1) out.push({ type: 'pace', category_id: c.category_id, amount: heading - c.budget })
    } else if (!c.budget && c.usual && c.spent > c.usual * 1.2 && c.spent - c.usual >= 100) {
      out.push({ type: 'usual', category_id: c.category_id, amount: c.spent - c.usual })
    }
  }
  const horizon = addMonths(today, 3)
  const big = upcoming(data, horizon).filter((u) => u.kind === 'expense' && monthOf(u.date) > month && (u.planned || (u.recurring && u.recurring.every_months > 2)))
  if (big.length) {
    const amount = sum(big, (u) => u.amount), by = big[big.length - 1].date
    out.push({ type: 'bigBills', amount, count: big.length, by, perMonth: amount / Math.max(1, monthsBetween(month, monthOf(by))) })
  }
  const past = pastMonths(data, month, 3)
  const totals = past.length ? monthTotals(data, past, today) : []
  const saving = totals.length ? sum(totals, savedIn) / totals.length : null
  const needed = sum(data.goals.map((g) => goalView(g, data.goal_entries, today)), (g) => g.perMonth ?? 0)
  if (saving !== null && needed > Math.max(0, saving)) out.push({ type: 'goals', needed, saving })

  const subsId = data.categories.find((c) => c.key === 'subscriptions')?.id
  const subs = data.recurring.filter((r) => r.active && r.kind === 'expense' && r.category_id === subsId && r.occurrences === null)
  if (subs.length > 1) out.push({ type: 'subscriptions', count: subs.length, amount: sum(subs, (r) => (r.amount * 12) / r.every_months) })

  if (past.length) {
    const flexible = categorySpend(data, month, today)
      .filter((c) => FLEXIBLE.includes(data.categories.find((x) => x.id === c.category_id)?.key ?? '') && (c.usual ?? 0) >= 200)
      .sort((a, b) => b.usual! - a.usual!)[0]
    if (flexible) out.push({ type: 'trim', category_id: flexible.category_id, amount: flexible.usual! * 0.2 * 12 })
  }
  let streak = 0
  for (let m = shiftMonth(month, -1); ; m = shiftMonth(m, -1)) {
    const [t] = monthTotals(data, [m], today)
    if (t.income <= 0 || savedIn(t) <= 0) break
    streak++
  }
  if (streak >= 2) out.push({ type: 'streak', months: streak })
  return out
}
