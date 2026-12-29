import { useState } from 'react'
import type { Nav } from '../App'
import { goalView, monthOf } from '../calc'
import { useApp } from '../store'
import { METHODS, type Flow, type GoalEntry, type Transaction } from '../types'
import { MonthNav } from '../ui'
import { MoneyDialog } from './Goals'

/** One line in the history: a normal entry, or money moved into or out of a goal. */
type Line = { id: string; date: string; created: string; kind: Flow; amount: number; icon: string; title: string; category: string; category_id: string; note: string; who: string | null; method: string; tx?: Transaction; entry?: GoalEntry }
const GOALS = 'goals'

export function History({ month, setMonth, openEntry }: Nav) {
  const { data, today, t, f, catName, personName } = useApp()
  const [query, setQuery] = useState(''), [cat, setCat] = useState(''), [who, setWho] = useState('any'), [method, setMethod] = useState('')
  const [entry, setEntry] = useState<GoalEntry | null>(null)
  const cats = new Map(data.categories.map((c) => [c.id, c]))
  const lines: Line[] = [
    ...data.transactions.filter((x) => !x.planned && monthOf(x.date) === month).map((x): Line => {
      const c = cats.get(x.category_id), category = catName(c)
      return { id: x.id, date: x.date, created: x.created_at, kind: x.kind, amount: x.amount, icon: c?.icon ?? '', title: x.note || category, category, category_id: x.category_id, note: x.note, who: x.paid_by, method: x.method, tx: x }
    }),
    ...data.goal_entries.filter((e) => monthOf(e.date) === month).map((e): Line => {
      const g = data.goals.find((x) => x.id === e.goal_id), title = (e.amount > 0 ? t.intoGoal : t.outOfGoal)(g?.name ?? '')
      return { id: e.id, date: e.date, created: e.updated_at, kind: e.amount > 0 ? 'expense' : 'income', amount: Math.abs(e.amount), icon: g?.icon ?? '🎯', title, category: t.savingsGoals, category_id: GOALS, note: title, who: e.created_by, method: '', entry: e }
    }),
  ]
  const q = query.trim().toLowerCase()
  const shown = lines
    .filter((x) => (!cat || x.category_id === cat) && (who === 'any' || (x.who ?? '') === who) && (!method || x.method === method)
      && (!q || `${x.note} ${x.category}`.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
  const days = [...Map.groupBy(shown, (x) => x.date)]
  const total = (k: Flow) => shown.filter((x) => x.kind === k).reduce((s, x) => s + x.amount, 0)
  const methodName = (m: string) => t.methods[m as keyof typeof t.methods] ?? ''

  const exportCsv = () => {
    const cell = (v: string | number) => {
      // A leading =, +, - or @ would run as a formula when the file is opened.
      const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
      return `"${s.replaceAll('"', '""')}"`
    }
    const rows = [
      [t.date, `${t.income}/${t.expense}`, t.amount, t.category, t.note, t.paidBy, t.method],
      ...shown.map((x) => [x.date, x.kind === 'income' ? t.income : t.expense, x.amount, x.category, x.note, personName(x.who), methodName(x.method)]),
    ]
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `kupa-${month}.csv` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const goal = entry && data.goals.find((g) => g.id === entry.goal_id)
  return (
    <section className="page">
      <h1 className="sr">{t.history}</h1>
      <MonthNav month={month} setMonth={setMonth} />
      <div className="filters">
        <input type="search" aria-label={t.search} placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label={t.category} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">{t.allCategories}</option>
          {data.categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {catName(c)}</option>)}
          <option value={GOALS}>🎯 {t.savingsGoals}</option>
        </select>
        <select aria-label={t.method} value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">{t.allMethods}</option>
          {METHODS.map((m) => <option key={m} value={m}>{t.methods[m]}</option>)}
        </select>
        <select aria-label={t.paidBy} value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="any">{t.everyone}</option>
          {data.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}
          <option value="">{t.joint}</option>
        </select>
      </div>
      <dl className="stats small">
        <div><dt>{t.income}</dt><dd>{f.money(total('income'))}</dd></div>
        <div><dt>{t.expenses}</dt><dd>{f.money(total('expense'))}</dd></div>
        <div><dt>{t.net}</dt><dd>{f.money(total('income') - total('expense'))}</dd></div>
      </dl>
      {!shown.length && <p className="empty">{lines.length ? t.nothingFound : t.emptyMonth}</p>}
      {days.map(([day, items]) => (
        <div key={day} className="day">
          <h2>{f.dayLong(day)}</h2>
          <ul className="rows">
            {items.map((x) => (
              <li key={x.id}><button className="row" onClick={() => (x.tx ? openEntry({ transaction: x.tx }) : setEntry(x.entry!))}>
                <i aria-hidden="true">{x.icon}</i>
                <span className="row-main"><b>{x.title}</b><small>{[x.title !== x.category && x.category, personName(x.who), methodName(x.method), x.tx?.recurring_id && t.recurringTag].filter(Boolean).join(', ')}</small></span>
                <span className={`row-sum ${x.kind}`}>{x.kind === 'income' ? f.signed(x.amount) : f.exact(x.amount)}</span>
              </button></li>
            ))}
          </ul>
        </div>
      ))}
      {shown.length > 0 && <button className="btn quiet" onClick={exportCsv}>{t.exportCsv}</button>}
      {entry && goal && <MoneyDialog view={goalView(goal, data.goal_entries, today)} sign={entry.amount > 0 ? 1 : -1} entry={entry} close={() => setEntry(null)} />}
    </section>
  )
}
