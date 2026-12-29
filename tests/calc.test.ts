import { describe, expect, it } from 'vitest'
import { addMonths, categorySpend, goalView, monthView, shiftMonth, spendByPerson, tips, upcoming, yearView } from '../src/calc'
import { formatters, strings } from '../src/i18n'
import type { Data, GoalEntry, Recurring, Transaction } from '../src/types'
import { parseAmount } from '../src/ui'

const today = '2026-06-15'
let n = 0
const tx = (x: Partial<Transaction>): Transaction => ({ id: `t${n++}`, updated_at: '', created_at: '', kind: 'expense', amount: 100, category_id: 'food', date: today, note: '', paid_by: null, method: 'credit_card', planned: false, recurring_id: null, ...x })
const rec = (x: Partial<Recurring>): Recurring => ({ id: `r${n++}`, updated_at: '', kind: 'expense', name: 'Rent', amount: 1000, category_id: 'home', paid_by: null, method: 'bank_transfer', start_date: '2026-01-20', every_months: 1, occurrences: null, posted: 5, active: true, ...x })
const entry = (amount: number, date: string): GoalEntry => ({ id: `e${n++}`, updated_at: '', goal_id: 'g', amount, date, created_by: 'dana' })
const cat = (id: string, x = {}) => ({ id, updated_at: '', kind: 'expense' as const, key: id, name: null, icon: '', monthly_budget: null, sort: 1, archived: false, ...x })
const data = (x: Partial<Data> = {}): Data => ({
  household: { id: 'h', updated_at: '', name: 'H', currency: 'ILS', monthly_savings_target: 0 },
  members: [{ user_id: 'dana', display_name: 'Dana', joined_at: '', updated_at: '' }],
  categories: [cat('food'), cat('home'), cat('subscriptions'), cat('eating_out')],
  transactions: [], recurring: [], goals: [], goal_entries: [], ...x,
})
const withTarget = (d: Data, monthly_savings_target: number): Data => ({ ...d, household: { ...d.household, monthly_savings_target } })

describe('dates', () => {
  it('keeps the 31st on the last day of short months without drifting', () => {
    expect([1, 2, 13].map((k) => addMonths('2027-01-31', k))).toEqual(['2027-02-28', '2027-03-31', '2028-02-29'])
  })
  it('crosses years in both directions', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})

describe('upcoming', () => {
  it('lists only unposted dates, stops at the last installment, and skips stopped items', () => {
    const d = data({ recurring: [rec({ start_date: '2026-04-20', occurrences: 4, posted: 2 }), rec({ active: false })] })
    expect(upcoming(d, '2027-12-31').map((u) => [u.date, u.nth])).toEqual([['2026-06-20', 3], ['2026-07-20', 4]])
  })
  it('includes overdue planned items', () => {
    expect(upcoming(data({ transactions: [tx({ planned: true, date: '2026-05-01' })] }), today)).toHaveLength(1)
  })
})

describe('month', () => {
  it('free = income - spent - still to come - savings target', () => {
    const d = withTarget(data({ transactions: [tx({ kind: 'income', amount: 10000 }), tx({ amount: 2500 }), tx({ planned: true, date: '2026-06-28', amount: 500 })], recurring: [rec({})] }), 1500)
    expect(monthView(d, '2026-06', today)).toMatchObject({ income: 10000, expense: 2500, expenseToCome: 1500, free: 4500, daysLeft: 16, perDay: 4500 / 16 })
  })
  it('counts an overdue planned item in the current month, not the month it was due', () => {
    const d = data({ transactions: [tx({ planned: true, date: '2026-05-01', amount: 70 })] })
    expect(monthView(d, '2026-06', today).expenseToCome).toBe(70)
    expect(monthView(d, '2026-05', today).expenseToCome).toBe(0)
  })
  it('counts goal deposits as expenses without holding the savings target back twice', () => {
    const base = withTarget(data({ transactions: [tx({ kind: 'income', amount: 10000 })] }), 2000)
    const after = { ...base, goal_entries: [entry(1500, today)] }
    expect(monthView(after, '2026-06', today)).toMatchObject({ expense: 1500, target: 500, free: 8000 })
    expect(monthView(base, '2026-06', today).free).toBe(8000)
  })
})

describe('year', () => {
  it('counts goal deposits as expense and withdrawals as income, and still reports them as saved', () => {
    const d = data({ transactions: [tx({ kind: 'income', amount: 10000 }), tx({ amount: 4000 })], goal_entries: [entry(3000, today), entry(-1000, today)] })
    expect(yearView(d, 2026, today)).toMatchObject({ income: 11000, expense: 7000, saved: 6000, toGoals: 2000, rate: 0.6 })
  })
  it('projects known items plus typical everyday spending, and does not repeat bills', () => {
    const d = data({
      transactions: [tx({ date: '2026-03-10', amount: 900 }), tx({ date: '2026-04-10', amount: 1000 }), tx({ date: '2026-05-10', amount: 5000 }), tx({ date: '2026-05-20', amount: 1000, recurring_id: 'x' }), tx({ amount: 400 })],
      recurring: [rec({})],
    })
    // Typical is the median, 1000: 600 left for June and 6 more months. Rent: 7 more payments.
    expect(yearView(d, 2026, today).projected).toMatchObject({ everyday: 1000, expense: 8300 + 600 + 6000 + 7000 })
  })
  it('has no projection for past years', () => expect(yearView(data(), 2025, today).projected).toBeNull())
})

describe('people, categories and goals', () => {
  it('adds goal deposits to the person who made them', () => {
    expect(spendByPerson(data({ transactions: [tx({ paid_by: 'dana', amount: 50 })], goal_entries: [entry(100, today)] }), '2026-06')[0].spent).toBe(150)
  })
  it('compares with the usual month', () => {
    const d = data({ transactions: [tx({ date: '2026-04-01', amount: 200 }), tx({ date: '2026-05-01', amount: 400 }), tx({ amount: 50 })] })
    expect(categorySpend(d, '2026-06', today)[0]).toMatchObject({ spent: 50, usual: 300 })
  })
  it('works out the monthly amount and the finish month', () => {
    const goal = { id: 'g', updated_at: '', created_at: '', name: 'Trip', icon: '', target: 6000, target_date: '2026-10-01' }
    expect(goalView(goal, [entry(1000, '2026-05-01'), entry(1000, '2026-06-01')], today)).toMatchObject({ saved: 2000, left: 4000, perMonth: 1000, pace: 1000, eta: '2026-10' })
  })
})

describe('tips', () => {
  it('warns when bills to come push a category over budget', () => {
    const d = data({ categories: [cat('home', { monthly_budget: 800 })], recurring: [rec({})] })
    expect(tips(d, today)).toContainEqual({ type: 'over', category_id: 'home', amount: 200 })
  })
  it('does not extrapolate a bill that was already paid this month', () => {
    const d = data({ categories: [cat('home', { monthly_budget: 1100 })], transactions: [tx({ category_id: 'home', amount: 1000, recurring_id: 'r' })] })
    expect(tips(d, today)).toEqual([])
  })
})

it('reads typed amounts and rejects nonsense', () => {
  expect(['1,234.50', '₪ 80', '.5', '12.'].map(parseAmount)).toEqual([1234.5, 80, 0.5, 12])
  expect(['', '0', '-5', 'abc', '1.2.3'].map(parseAmount)).toEqual([null, null, null, null, null])
})
it('formats shekels in both languages and never shows minus zero', () => {
  expect(formatters('he', 'ILS').money(1234)).toContain('₪')
  expect(formatters('en', 'ILS').money(-0.2)).toBe('\u2066₪0\u2069')
})
it('has every built-in category and payment method in Hebrew', () => {
  expect(Object.keys(strings.he.cat)).toEqual(Object.keys(strings.en.cat))
  expect(Object.keys(strings.he.methods)).toEqual(Object.keys(strings.en.methods))
})
