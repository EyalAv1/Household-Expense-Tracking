import { useState, type FormEvent } from 'react'
import { insert, remove, update } from '../api'
import { goalView, monthOf, monthTotals, pastMonths, type GoalView } from '../calc'
import { useApp } from '../store'
import type { Goal, GoalEntry } from '../types'
import { Dialog, Field, parseAmount, SureButton } from '../ui'

const ICONS = ['🎯', '🛟', '🏡', '✈️', '🚗', '👶', '🎓', '💍', '🛋️', '💻', '🎉', '📈']

export function Goals() {
  const { data, today, t, f } = useApp()
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  const [moving, setMoving] = useState<{ view: GoalView; sign: 1 | -1 } | null>(null)
  const views = data.goals.map((g) => goalView(g, data.goal_entries, today)).sort((a, b) => a.goal.created_at.localeCompare(b.goal.created_at))
  const past = pastMonths(data, monthOf(today), 3)
  const typical = past.length ? monthTotals(data, past, today).reduce((s, m) => s + m.expense - m.toGoals, 0) / past.length : 0
  return (
    <section className="page">
      <div className="section-head"><h1>{t.goals}</h1><button className="btn" onClick={() => setEditing('new')}>{t.newGoal}</button></div>
      {!views.length && <p className="empty">{t.emptyGoals} {typical > 0 && t.emergencySize(f.money(Math.ceil((typical * 3) / 500) * 500))}</p>}
      {views.length > 0 && <p className="hint">{t.totalSaved}: <b>{f.money(views.reduce((s, v) => s + v.saved, 0))}</b>. {t.goalsNote}</p>}
      <div className="goals">{views.map((v) => <GoalCard key={v.goal.id} view={v} edit={() => setEditing(v.goal)} move={(sign) => setMoving({ view: v, sign })} />)}</div>
      {editing && <GoalDialog goal={editing === 'new' ? null : editing} close={() => setEditing(null)} />}
      {moving && <MoneyDialog {...moving} close={() => setMoving(null)} />}
    </section>
  )
}

function GoalCard({ view: v, edit, move }: { view: GoalView; edit: () => void; move: (sign: 1 | -1) => void }) {
  const { data, today, t, f, personName } = useApp()
  const share = Math.min(1, v.saved / v.goal.target)
  const latest = data.goal_entries.filter((e) => e.goal_id === v.goal.id).sort((a, b) => b.date.localeCompare(a.date) || b.updated_at.localeCompare(a.updated_at)).slice(0, 3)
  const lines = !v.left ? [t.goalDone]
    : [v.perMonth !== null && (v.monthsLeft === 0 && v.goal.target_date! < today ? t.goalLate(f.dayYear(v.goal.target_date!)) : t.needPerMonth(f.money(v.perMonth), f.dayYear(v.goal.target_date!))),
      v.eta ? t.goalEta(f.monthYear(v.eta)) : t.goalStart].filter(Boolean)
  return (
    <article className="goal">
      <div className="jar" role="img" aria-label={f.percent(share)}><i style={{ height: `${share * 100}%` }} /><span aria-hidden="true">{v.goal.icon}</span></div>
      <div className="goal-main">
        <div className="section-head"><h2>{v.goal.name}</h2><button className="link" onClick={edit}>{t.edit}</button></div>
        <p className="goal-sum"><b>{f.money(v.saved)}</b> {t.goalOf(f.money(v.goal.target))} <span className="sub">({f.percent(share)})</span></p>
        {lines.map((l) => <p key={l as string} className="hint">{l}</p>)}
        <div className="actions">
          <button className="btn small" onClick={() => move(1)}>{t.putIn}</button>
          {v.saved > 0 && <button className="btn quiet small" onClick={() => move(-1)}>{t.takeOut}</button>}
        </div>
        {latest.length > 0 && <ul className="latest" aria-label={t.lastDeposits}>{latest.map((e) => <li key={e.id}><span>{f.day(e.date)}, {personName(e.created_by)}</span><b>{f.signed(e.amount)}</b></li>)}</ul>}
      </div>
    </article>
  )
}

function useSave(close: () => void) {
  const { act } = useApp()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (change: () => Promise<unknown>) => {
    setBusy(true)
    const failure = await act(change)
    setBusy(false)
    if (failure) setError(failure); else close()
  }
  return { error, setError, busy, run }
}

function GoalDialog({ goal, close }: { goal: Goal | null; close: () => void }) {
  const { data, t, today } = useApp()
  const [name, setName] = useState(goal?.name ?? ''), [icon, setIcon] = useState(goal?.icon ?? '🎯')
  const [target, setTarget] = useState(goal ? String(goal.target) : ''), [by, setBy] = useState(goal?.target_date ?? '')
  const { error, setError, busy, run } = useSave(close)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = parseAmount(target)
    if (!name.trim()) return setError(t.needName)
    if (n === null) return setError(t.needAmount)
    const row = { name: name.trim(), icon, target: n, target_date: by || null }
    void run(() => (goal ? update(data.household.id, 'goals', goal, row) : insert(data.household.id, 'goals', row)))
  }
  return (
    <Dialog title={goal ? t.editGoal : t.newGoal} close={close}>
      <form onSubmit={submit} noValidate>
        <Field label={t.goalName}><input autoFocus maxLength={60} placeholder={t.goalPlaceholder} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <fieldset className="chips icons"><legend>{t.icon}</legend>{ICONS.map((x) => <label key={x}><input type="radio" name="icon" checked={x === icon} onChange={() => setIcon(x)} /><span>{x}</span></label>)}</fieldset>
        <div className="pair">
          <Field label={t.target}><input inputMode="decimal" dir="ltr" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label={t.by}><input type="date" min={goal ? undefined : today} max="2099-12-31" value={by} onChange={(e) => setBy(e.target.value)} /></Field>
        </div>
        {goal && <p className="hint">{t.goalRemoveHint}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="btn" disabled={busy}>{t.save}</button>
          {goal && <SureButton label={t.remove} sure={t.removeSure} disabled={busy} onSure={() => void run(() => remove(data.household.id, 'goals', goal.id))} />}</div>
      </form>
    </Dialog>
  )
}

/** Adds a deposit or withdrawal, or corrects an earlier one when `entry` is given. */
export function MoneyDialog({ view: v, sign, entry, close }: { view: GoalView; sign: 1 | -1; entry?: GoalEntry; close: () => void }) {
  const { data, t, f, today } = useApp()
  const [amount, setAmount] = useState(entry ? String(Math.abs(entry.amount)) : ''), [date, setDate] = useState(entry?.date ?? today)
  const { error, setError, busy, run } = useSave(close)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = parseAmount(amount)
    if (n === null) return setError(t.needAmount)
    if (!date || date > today) return setError(t.needDate)
    const available = v.saved - (entry?.amount ?? 0)
    if (available + n * sign < 0) return setError(t.notEnoughInGoal(f.exact(available)))
    const row = { amount: n * sign, date }
    void run(() => (entry ? update(data.household.id, 'goal_entries', entry, row) : insert(data.household.id, 'goal_entries', { goal_id: v.goal.id, ...row })))
  }
  return (
    <Dialog title={`${sign > 0 ? t.putIn : t.takeOut}: ${v.goal.name}`} close={close}>
      <form onSubmit={submit} noValidate>
        <Field label={t.amount}><input className="amount" autoFocus inputMode="decimal" dir="ltr" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={t.date}><input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="btn" disabled={busy}>{t.save}</button>
          {entry && <SureButton label={t.remove} sure={t.removeSure} disabled={busy} onSure={() => void run(() => remove(data.household.id, 'goal_entries', entry.id))} />}</div>
      </form>
    </Dialog>
  )
}
