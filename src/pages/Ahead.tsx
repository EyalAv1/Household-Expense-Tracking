import { useState } from 'react'
import type { Nav } from '../App'
import { update } from '../api'
import { addDays, addMonths, lastDay, monthOf, shiftMonth, upcoming, type Upcoming } from '../calc'
import { useApp } from '../store'

export function UpcomingRow({ item: u, openEntry }: { item: Upcoming; openEntry: Nav['openEntry'] }) {
  const { data, t, f, catName, personName } = useApp()
  const c = data.categories.find((x) => x.id === u.category_id)
  const r = u.recurring
  return (
    <li><button className="row" onClick={() => openEntry(r ? { recurring: r } : { transaction: u.planned })}>
      <i aria-hidden="true">{c?.icon}</i>
      <span className="row-main"><b>{u.name || catName(c)}</b><small>{[f.day(u.date), personName(u.paid_by), t.methods[(u.planned ?? r!).method], r?.occurrences && t.paymentOf(u.nth!, r.occurrences)].filter(Boolean).join(', ')}</small></span>
      <span className={`row-sum ${u.kind}`}>{u.kind === 'income' ? f.signed(u.amount) : f.exact(u.amount)}</span>
    </button></li>
  )
}

export function Ahead({ openEntry }: Nav) {
  const { data, today, t, f, act, catName } = useApp()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const all = upcoming(data, lastDay(shiftMonth(monthOf(today), 11)))
  const due = all.filter((u) => u.planned && u.date <= today)
  const months = [...Map.groupBy(all.filter((u) => !due.includes(u)), (u) => monthOf(u.date))]
  const recurring = data.recurring.filter((r) => r.active && (r.occurrences === null || r.posted < r.occurrences)).sort((a, b) => a.kind.localeCompare(b.kind) || b.amount - a.amount)
  const average = recurring.filter((r) => r.kind === 'expense').reduce((s, r) => s + r.amount / r.every_months, 0)
  const every = (n: number) => ({ 1: t.monthly, 2: t.every2, 3: t.every3, 6: t.every6, 12: t.yearly })[n] ?? ''

  const confirm = async (u: Upcoming) => {
    setBusy(true)
    setError(await act(() => update(data.household.id, 'transactions', u.planned!, { planned: false })))
    setBusy(false)
  }
  return (
    <section className="page">
      <div className="section-head"><h1>{t.ahead}</h1><button className="btn quiet" onClick={() => openEntry({ date: addDays(today, 30) })}>{t.planExpense}</button></div>
      {error && <p className="error" role="alert">{error}</p>}
      {due.length > 0 && (
        <div className="due">
          <h2>{t.dueNow}</h2>
          <ul className="rows">{due.map((u) => (
            <li key={u.key} className="due-row"><ul className="rows"><UpcomingRow item={u} openEntry={openEntry} /></ul>
              <button className="btn small" disabled={busy} onClick={() => void confirm(u)}>{u.kind === 'income' ? t.markReceived : t.markPaid}</button></li>
          ))}</ul>
        </div>
      )}
      <div className="columns">
        <section>
          <h2>{t.nextMonths}</h2>
          {!months.length && <p className="empty">{t.emptyAhead}</p>}
          {months.map(([m, items], i) => {
            const net = items.reduce((s, u) => s + (u.kind === 'income' ? u.amount : -u.amount), 0)
            const out = items.reduce((s, u) => s + (u.kind === 'expense' ? u.amount : 0), 0)
            return (
              <details key={m} open={i < 2}>
                <summary><b>{f.monthYear(m)}</b><span>{t.expenses} {f.money(out)}</span><span>{t.net} {f.money(net)}</span></summary>
                <ul className="rows">{items.map((u) => <UpcomingRow key={u.key} item={u} openEntry={openEntry} />)}</ul>
              </details>
            )
          })}
        </section>
        <section>
          <h2>{t.recurringTitle}</h2>
          {recurring.length ? <p className="hint">{t.expenses}: {t.perMonthTotal(f.money(average))}</p> : <p className="empty">{t.noRecurring}</p>}
          <ul className="rows">
            {recurring.map((r) => {
              const c = data.categories.find((x) => x.id === r.category_id)
              return (
                <li key={r.id}><button className="row" onClick={() => openEntry({ recurring: r })}>
                  <i aria-hidden="true">{c?.icon}</i>
                  <span className="row-main"><b>{r.name}</b><small>{[r.occurrences ? t.paymentOf(r.posted + 1, r.occurrences) : every(r.every_months), t.nextOn(f.day(addMonths(r.start_date, r.posted * r.every_months))), catName(c)].join(', ')}</small></span>
                  <span className={`row-sum ${r.kind}`}>{r.kind === 'income' ? f.signed(r.amount) : f.exact(r.amount)}</span>
                </button></li>
              )
            })}
          </ul>
        </section>
      </div>
    </section>
  )
}
