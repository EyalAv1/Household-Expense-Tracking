export type Flow = 'income' | 'expense'
export const METHODS = ['credit_card', 'debit_card', 'bank_transfer', 'direct_debit', 'cash', 'app', 'check', 'other'] as const
export type Method = (typeof METHODS)[number]
/** Calendar date, "YYYY-MM-DD". Kept as text so no time zone can shift it. */
export type Day = string
/** Calendar month, "YYYY-MM". */
export type Month = string

type Row = { id: string; updated_at: string }

export type Household = Row & { name: string; currency: string; monthly_savings_target: number }
export type Member = { user_id: string; display_name: string; joined_at: string; updated_at: string }
export type Category = Row & {
  kind: Flow; key: string | null; name: string | null; icon: string
  monthly_budget: number | null; sort: number; archived: boolean
}
export type Transaction = Row & {
  kind: Flow; amount: number; category_id: string; date: Day; note: string
  paid_by: string | null; method: Method; planned: boolean; recurring_id: string | null; created_at: string
}
export type Recurring = Row & {
  kind: Flow; name: string; amount: number; category_id: string; paid_by: string | null; method: Method
  start_date: Day; every_months: number; occurrences: number | null; posted: number; active: boolean
}
export type Goal = Row & { name: string; icon: string; target: number; target_date: Day | null; created_at: string }
/** Positive: put into the goal, counted as an expense. Negative: taken out, counted as income. */
export type GoalEntry = Row & { goal_id: string; amount: number; date: Day; created_by: string | null }

export type Data = {
  household: Household
  members: Member[]
  categories: Category[]
  transactions: Transaction[]
  recurring: Recurring[]
  goals: Goal[]
  goal_entries: GoalEntry[]
}
