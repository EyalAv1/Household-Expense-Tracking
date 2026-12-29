import { useState, type FormEvent } from 'react'
import { createInvite, insert, renameMe, signOut, update } from '../api'
import type { Lang } from '../i18n'
import { useApp, useLang } from '../store'
import type { Category, Flow } from '../types'
import { Field, parseAmount, Segmented } from '../ui'

export function Settings() {
  const { data, me, t, act } = useApp()
  const { lang, setLang } = useLang()
  const [error, setError] = useState<string | null>(null)
  const save = async (change: () => Promise<unknown>) => setError(await act(change))
  const h = data.household
  return (
    <section className="page settings">
      <h1>{t.settings}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <section>
        <h2>{t.plan}</h2>
        <Field label={t.savingsTarget} hint={t.savingsTargetHint}>
          <AmountInput key={h.updated_at} value={h.monthly_savings_target || null} save={(n) => save(() => update(h.id, 'households', h, { monthly_savings_target: n ?? 0 }))} />
        </Field>
      </section>
      <section>
        <h2>{t.people}</h2>
        <ul className="plain">{data.members.map((m) => <li key={m.user_id}>{m.display_name}{m.user_id === me.user_id && ` (${t.you})`}</li>)}</ul>
        {data.members.length < 2 && <Invite />}
      </section>
      <section>
        <h2>{t.budgets}</h2>
        <CategoryList kind="expense" save={save} />
        <h3>{t.income}</h3>
        <CategoryList kind="income" save={save} />
      </section>
      <section>
        <h2>{t.preferences}</h2>
        <div className="field"><span>{t.language}</span><Segmented<Lang> label={t.language} value={lang} options={[['he', 'עברית'], ['en', 'English']]} onChange={setLang} /></div>
        <Field label={t.currency} hint={t.currencyHint}>
          <select value={h.currency} onChange={(e) => void save(() => update(h.id, 'households', h, { currency: e.target.value }))}>
            <option value="ILS">₪ ILS</option><option value="USD">$ USD</option><option value="EUR">€ EUR</option><option value="GBP">£ GBP</option>
          </select>
        </Field>
        <Field label={t.householdName}><TextInput key={h.name} value={h.name} max={60} save={(name) => save(() => update(h.id, 'households', h, { name }))} /></Field>
        <Field label={t.yourName}><TextInput key={me.display_name} value={me.display_name} max={40} save={(name) => save(() => renameMe(h.id, me, name))} /></Field>
        <button className="btn quiet" onClick={() => void signOut()}>{t.signOut}</button>
      </section>
    </section>
  )
}

/** Saves when you leave the field or press Enter. Empty means none. */
function AmountInput({ value, save, label, placeholder }: { value: number | null; save: (n: number | null) => void; label?: string; placeholder?: string }) {
  const [text, setText] = useState(value === null ? '' : String(value))
  const commit = () => {
    const n = parseAmount(text)
    if (n === null && text.trim() && Number(text) !== 0) return setText(value === null ? '' : String(value))
    if (n !== value) save(n)
  }
  return <input inputMode="decimal" dir="ltr" aria-label={label} placeholder={placeholder ?? '0'} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
}
function TextInput({ value, save, max }: { value: string; save: (s: string) => void; max: number }) {
  const [text, setText] = useState(value)
  const commit = () => { const s = text.trim(); if (!s) setText(value); else if (s !== value) save(s) }
  return <input maxLength={max} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
}

function Invite() {
  const { data, t, act } = useApp()
  const [code, setCode] = useState(''), [copied, setCopied] = useState(false), [error, setError] = useState<string | null>(null)
  const link = `${location.origin}/#join=${code}`
  if (!code) return (
    <div className="invite">
      <h3>{t.inviteTitle}</h3>
      <button className="btn" onClick={async () => setError(await act(async () => setCode(await createInvite(data.household.id))))}>{t.makeInvite}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
  return (
    <div className="invite">
      <h3>{t.inviteTitle}</h3>
      <p>{t.inviteText}</p>
      <input readOnly dir="ltr" aria-label={t.inviteTitle} value={link} onFocus={(e) => e.target.select()} />
      <div className="actions">
        <button className="btn small" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true) }}>{copied ? t.copied : t.copyLink}</button>
        {'share' in navigator && <button className="btn quiet small" onClick={() => void navigator.share({ url: link }).catch(() => {})}>{t.shareLink}</button>}
      </div>
      <p className="hint">{t.orCode} <bdi className="code">{code}</bdi></p>
    </div>
  )
}

function CategoryList({ kind, save }: { kind: Flow; save: (c: () => Promise<unknown>) => Promise<void> }) {
  const { data, t, catName } = useApp()
  const [name, setName] = useState(''), [icon, setIcon] = useState('🏷️')
  const all = data.categories.filter((c) => c.kind === kind).sort((a, b) => a.sort - b.sort)
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    void save(() => insert(data.household.id, 'categories', { kind, name: name.trim(), icon: icon.trim() || '🏷️' })).then(() => setName(''))
  }
  const row = (c: Category) => (
    <li key={c.id}>
      <span className="cat-name"><i aria-hidden="true">{c.icon}</i>{catName(c)}</span>
      {kind === 'expense' && !c.archived && <AmountInput key={c.updated_at} label={`${t.budget}: ${catName(c)}`} placeholder={t.noBudget} value={c.monthly_budget} save={(n) => void save(() => update(data.household.id, 'categories', c, { monthly_budget: n }))} />}
      <button className="link" aria-label={`${c.archived ? t.unhide : t.hide}: ${catName(c)}`} onClick={() => void save(() => update(data.household.id, 'categories', c, { archived: !c.archived }))}>{c.archived ? t.unhide : t.hide}</button>
    </li>
  )
  const hidden = all.filter((c) => c.archived)
  return (
    <>
      <ul className="budget-list">{all.filter((c) => !c.archived).map(row)}</ul>
      <form className="new-cat" onSubmit={add}>
        <input className="icon-input" aria-label={t.icon} maxLength={8} value={icon} onChange={(e) => setIcon(e.target.value)} />
        <input aria-label={t.newCategory} placeholder={t.newCategory} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn quiet small">{t.add}</button>
      </form>
      {hidden.length > 0 && <details><summary>{t.hidden} ({hidden.length})</summary><ul className="budget-list">{hidden.map(row)}</ul></details>}
    </>
  )
}
