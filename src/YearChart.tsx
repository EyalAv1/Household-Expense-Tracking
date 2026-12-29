import { useState } from 'react'
import { savedIn, type MonthTotals } from './calc'
import { useApp } from './store'

/** Smallest round axis top that holds `max`, in four steps. */
function axis(max: number) {
  const raw = Math.max(max, 100) / 4, p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!
  return [0, 1, 2, 3, 4].map((i) => i * step)
}

// Built from boxes rather than SVG so months follow the reading direction in Hebrew and English.
export function YearChart({ months, selected, select }: { months: MonthTotals[]; selected: string; select: (m: string) => void }) {
  const { t, f } = useApp()
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState<string | null>(null)
  const ticks = axis(Math.max(...months.flatMap((m) => [m.income + m.incomeToCome, m.expense + m.expenseToCome])))
  const top = ticks[4]
  const pct = (n: number) => `${(n / top) * 100}%`
  const anyToCome = months.some((m) => m.incomeToCome || m.expenseToCome)
  return (
    <figure className="year-chart">
      <figcaption>
        <h3>{t.monthByMonth}</h3>
        <span className="key"><i className="income" />{t.income}</span>
        <span className="key"><i className="expense" />{t.expenses}</span>
        {anyToCome && <span className="key"><i className="soon" />{t.expected}</span>}
        <button className="link" onClick={() => setTable(!table)}>{table ? t.showChart : t.showTable}</button>
      </figcaption>
      {table ? (
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">{t.month}</th><th scope="col">{t.income}</th><th scope="col">{t.expenses}</th><th scope="col">{t.saved}</th>{anyToCome && <th scope="col">{t.expected}</th>}</tr></thead>
            <tbody>{months.map((m) => (
              <tr key={m.month}><th scope="row">{f.month(m.month)}</th><td>{f.money(m.income)}</td><td>{f.money(m.expense)}</td><td>{f.money(savedIn(m))}</td>{anyToCome && <td>{f.money(m.incomeToCome - m.expenseToCome)}</td>}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="plot">
          <div className="ticks" aria-hidden="true">{ticks.slice(1).map((n) => <span key={n} style={{ bottom: pct(n) }}>{f.compact(n)}</span>)}</div>
          <div className="bars">
            {ticks.map((n) => <hr key={n} style={{ bottom: pct(n) }} aria-hidden="true" />)}
            {months.map((m, i) => (
              <button key={m.month} className="slot" aria-pressed={m.month === selected}
                aria-label={`${f.month(m.month)}. ${t.income} ${f.money(m.income + m.incomeToCome)}, ${t.expenses} ${f.money(m.expense + m.expenseToCome)}`}
                onClick={() => select(m.month)} onPointerEnter={() => setHover(m.month)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(m.month)} onBlur={() => setHover(null)}>
                <span className="col income"><i className="soon" style={{ height: pct(m.incomeToCome) }} /><i style={{ height: pct(m.income) }} /></span>
                <span className="col expense"><i className="soon" style={{ height: pct(m.expenseToCome) }} /><i style={{ height: pct(m.expense) }} /></span>
                <span className="tick">{f.monthNarrow(m.month)}</span>
                {hover === m.month && (
                  <span className={`tip ${i > 5 ? 'end' : ''}`} aria-hidden="true">
                    <b>{f.monthYear(m.month)}</b>
                    <span><i className="income" /><b>{f.money(m.income)}</b> {t.income}</span>
                    <span><i className="expense" /><b>{f.money(m.expense)}</b> {t.expenses}</span>
                    {(m.incomeToCome > 0 || m.expenseToCome > 0) && <span>{t.expected}: <b>{f.money(m.incomeToCome)}</b> / <b>{f.money(m.expenseToCome)}</b></span>}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </figure>
  )
}
