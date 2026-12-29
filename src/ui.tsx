import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { monthOf, shiftMonth } from './calc'
import { useApp, useLang } from './store'
import type { Month } from './types'

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { t } = useLang()
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={close} onMouseDown={(e) => { if (e.target === ref.current) close() }}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn" onClick={close} aria-label={t.close}>✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** Asks for a second tap instead of opening a confirmation box. */
export function SureButton({ label, sure, onSure, disabled }: { label: string; sure: string; onSure: () => void; disabled?: boolean }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])
  return <button type="button" className={`btn quiet danger ${armed ? 'armed' : ''}`} disabled={disabled} onClick={() => (armed ? onSure() : setArmed(true))}>{armed ? sure : label}</button>
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const name = useId()
  return (
    <fieldset className="segmented">
      <legend className="sr">{label}</legend>
      {options.map(([v, text]) => (
        <label key={v}><input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} /><span>{text}</span></label>
      ))}
    </fieldset>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

export function MonthNav({ month, setMonth }: { month: Month; setMonth: (m: Month) => void }) {
  const { f, t, today } = useApp()
  const { lang } = useLang()
  const [prev, next] = lang === 'he' ? ['›', '‹'] : ['‹', '›']
  return (
    <div className="month-nav">
      <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t.prevMonth}>{prev}</button>
      <button className="month-name" onClick={() => setMonth(monthOf(today))} aria-live="polite">{f.monthYear(month)}</button>
      <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t.nextMonth}>{next}</button>
    </div>
  )
}

/** Reads "1,234.50" the way people type it. Null when it isn't a positive amount. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[\s,₪$€£]/g, '')
  if (!/^\d*\.?\d+$|^\d+\.$/.test(clean)) return null
  const n = Math.round(Number(clean) * 100) / 100
  return n > 0 && n < 1e10 ? n : null
}
