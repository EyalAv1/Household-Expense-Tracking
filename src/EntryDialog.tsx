import { useState, type FormEvent } from 'react'
import { insert, remove, update } from './api'
import { useApp } from './store'
import { METHODS, type Flow, type Method, type Recurring, type Transaction } from './types'
import { Dialog, Field, parseAmount, Segmented, SureButton } from './ui'

export type EntryDraft = { transaction?: Transaction; recurring?: Recurring; kind?: Flow; date?: string; repeat?: string }

const REPEATS = { monthly: 1, every2: 2, every3: 3, every6: 6, yearly: 12 } as const
type Repeat = 'once' | 'installments' | keyof typeof REPEATS

/** One form for everything: a past expense, a future one, a repeating bill, or a purchase in installments. */
export function EntryDialog({ draft, close }: { draft: EntryDraft; close: () => void }) {
  const { data, me, today, t, f, act, catName } = useApp()
  const { transaction: tx, recurring: rec } = draft
  const old = tx ?? rec
  const [kind, setKind] = useState<Flow>(old?.kind ?? draft.kind ?? 'expense')
  const [amount, setAmount] = useState(old ? String(old.amount) : '')
  const [category, setCategory] = useState(old?.category_id ?? '')
  const [date, setDate] = useState(tx?.date ?? draft.date ?? today)
  const [note, setNote] = useState(tx?.note ?? rec?.name ?? '')
  const [paidBy, setPaidBy] = useState(old ? (old.paid_by ?? '') : me.user_id)
  // Starts from whatever this person used last; most entries are made the same way.
  const lastMethod = (k: Flow) => METHODS.find((m) => m === localStorage.getItem(`method:${k}`)) ?? (k === 'income' ? 'bank_transfer' : 'credit_card')
  const [method, setMethod] = useState<Method>(old?.method ?? lastMethod(kind))
  const [repeat, setRepeat] = useState<Repeat>((draft.repeat as Repeat) ?? 'once')
  const [count, setCount] = useState('12')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const repeating = !!rec || repeat !== 'once'
  const value = parseAmount(amount), n = Number(count)
  const countOk = Number.isInteger(n) && n >= 2 && n <= 120
  const future = date > today

  const run = async (change: () => Promise<unknown>) => {
    setBusy(true)
    const failure = await act(change)
    setBusy(false)
    if (failure) setError(failure); else close()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (value === null) return setError(t.needAmount)
    if (!category) return setError(t.needCategory)
    if (!date) return setError(t.needDate)
    if (repeating && !note.trim()) return setError(t.needName)
    if (repeat === 'installments' && !countOk) return setError(t.needPayments)
    const common = { kind, category_id: category, paid_by: paidBy || null, method }
    if (!old) localStorage.setItem(`method:${kind}`, method)
    if (rec) return run(() => update(data.household.id, 'recurring', rec, { ...common, amount: value, name: note.trim() }))
    if (tx) return run(() => update(data.household.id, 'transactions', tx, { ...common, amount: value, note: note.trim(), date, planned: future }))
    if (repeat === 'once') return run(() => insert(data.household.id, 'transactions', { ...common, amount: value, note: note.trim(), date, planned: future }))
    const each = repeat === 'installments' ? Math.max(0.01, Math.round((value / n) * 100) / 100) : value
    return run(() => insert(data.household.id, 'recurring', {
      ...common, amount: each, name: note.trim(), start_date: date,
      every_months: repeat === 'installments' ? 1 : REPEATS[repeat], occurrences: repeat === 'installments' ? n : null,
    }))
  }

  const title = old ? (kind === 'income' ? t.editIncome : t.editExpense) : kind === 'income' ? t.addIncomeTitle : t.addExpense
  const cats = data.categories.filter((c) => c.kind === kind && (!c.archived || c.id === category)).sort((a, b) => a.sort - b.sort)
  return (
    <Dialog title={title} close={close}>
      <form onSubmit={submit} noValidate>
        {!old && <Segmented label={t.category} value={kind} options={[['expense', t.expense], ['income', t.income]]}
          onChange={(k) => { setKind(k); setCategory(''); setMethod(lastMethod(k)); if (k === 'income' && repeat === 'installments') setRepeat('once') }} />}
        <Field label={repeat === 'installments' ? t.totalAmount : t.amount}>
          <input className="amount" inputMode="decimal" dir="ltr" autoComplete="off" autoFocus={!old} value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <fieldset className="chips">
          <legend>{t.category}</legend>
          {cats.map((c) => (
            <label key={c.id}><input type="radio" name="category" checked={category === c.id} onChange={() => setCategory(c.id)} /><span><i aria-hidden="true">{c.icon}</i>{catName(c)}</span></label>
          ))}
        </fieldset>
        <Field label={repeating ? t.name : t.note}>
          <input value={note} maxLength={repeating ? 80 : 200} placeholder={t.notePlaceholder} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {!rec && (
          <div className="pair">
            <Field label={repeating ? t.firstDate : t.date}><input type="date" min="2000-01-01" max="2099-12-31" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            {!tx && (
              <Field label={t.repeats}>
                <select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                  <option value="once">{t.once}</option>
                  {(Object.keys(REPEATS) as (keyof typeof REPEATS)[]).map((r) => <option key={r} value={r}>{t[r]}</option>)}
                  {kind === 'expense' && <option value="installments">{t.installments}</option>}
                </select>
              </Field>
            )}
          </div>
        )}
        {repeat === 'installments' && (
          <Field label={t.payments} hint={value && countOk ? t.installmentPlan(n, f.exact(Math.round((value / n) * 100) / 100)) : undefined}>
            <input type="number" min={2} max={120} dir="ltr" value={count} onChange={(e) => setCount(e.target.value)} />
          </Field>
        )}
        <Field label={kind === 'income' ? t.receivedVia : t.method}>
          <select value={method} onChange={(e) => setMethod(e.target.value as Method)}>{METHODS.map((m) => <option key={m} value={m}>{t.methods[m]}</option>)}</select>
        </Field>
        <div className="field">
          <span>{kind === 'income' ? t.receivedBy : t.paidBy}</span>
          <Segmented label={kind === 'income' ? t.receivedBy : t.paidBy} value={paidBy} options={[...data.members.map((m): [string, string] => [m.user_id, m.display_name]), ['', t.joint]]} onChange={setPaidBy} />
        </div>
        {!repeating && future && <p className="hint">{t.futureHint}</p>}
        {!rec && repeating && date < today && <p className="hint">{t.backfillHint}</p>}
        {rec && <p className="hint">{t.recurringEditHint}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="btn" disabled={busy}>{t.save}</button>
          {tx && <SureButton label={t.remove} sure={t.removeSure} disabled={busy} onSure={() => run(() => remove(data.household.id, 'transactions', tx.id))} />}
          {rec && <SureButton label={t.stop} sure={t.stopSure} disabled={busy} onSure={() => run(() => update(data.household.id, 'recurring', rec, { active: false }))} />}
        </div>
      </form>
    </Dialog>
  )
}
