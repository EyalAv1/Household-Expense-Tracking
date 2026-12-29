import type { Nav } from '../App'
import { addDays, categorySpend, monthOf, monthTotals, monthView, spendByMethod, spendByPerson, tips, upcoming, yearOf, yearView, type Tip } from '../calc'
import { useApp } from '../store'
import { MonthNav } from '../ui'
import { YearChart } from '../YearChart'
import { UpcomingRow } from './Ahead'

export function Overview({ month, setMonth, openEntry }: Nav) {
  const { data, today, t } = useApp()
  const soon = upcoming(data, addDays(today, 30))
  return (
    <>
      <Hero month={month} setMonth={setMonth} openEntry={openEntry} />
      <Year month={month} setMonth={setMonth} />
      <div className="columns">
        <Categories month={month} />
        <div>
          <Tips />
          <section>
            <div className="section-head"><h2>{t.comingUp}</h2><a className="link" href="#ahead">{t.seeAll}</a></div>
            {soon.length ? <ul className="rows">{soon.slice(0, 6).map((u) => <UpcomingRow key={u.key} item={u} openEntry={openEntry} />)}</ul> : <p className="empty">{t.nothingAhead}</p>}
          </section>
          <People month={month} />
        </div>
      </div>
    </>
  )
}

function Hero({ month, setMonth, openEntry }: Nav) {
  const { data, today, t, f } = useApp()
  const v = monthView(data, month, today)
  const now = monthOf(today), income = v.income + v.incomeToCome
  const name = f.month(month)
  const label = v.free < 0 ? t.shortIn(name) : month < now ? t.leftIn(name) : month === now ? t.freeToSpend : t.freeIn(name)
  const parts = ([['spent', v.expense - v.toGoals], ['toPay', v.expenseToCome], ['toSave', v.target + v.toGoals], ['free', Math.max(0, v.free)]] as const).filter(([, n]) => n > 0)
  return (
    <section className="hero">
      <MonthNav month={month} setMonth={setMonth} />
      {income === 0 && month >= now ? (
        <div className="hero-empty"><p>{t.addIncomeFirst}</p><button className="btn light" onClick={() => openEntry({ kind: 'income', repeat: 'monthly' })}>{t.addIncome}</button></div>
      ) : (
        <>
          <h1>{label}</h1>
          <p className="hero-figure">{f.money(Math.abs(v.free))}</p>
          <p className="hero-note">{v.free < 0 && month >= now ? t.overBy : v.perDay > 0 && month === now ? t.perDay(f.money(v.perDay), v.daysLeft) : t.monthIncome(f.money(income))}</p>
        </>
      )}
      {parts.length > 0 && (
        <>
          <div className="pour" aria-hidden="true">{parts.map(([k, n]) => <i key={k} className={k} style={{ flexGrow: n }} title={`${t[k]}: ${f.money(n)}`} />)}</div>
          <dl className="pour-key">{parts.map(([k, n]) => <div key={k} className={k}><dt>{t[k]}</dt><dd>{f.money(n)}</dd></div>)}</dl>
          {month >= now && <a className="hero-link" href="#settings">{data.household.monthly_savings_target ? t.changeTarget : t.setTarget}</a>}
        </>
      )}
    </section>
  )
}

function Year({ month, setMonth }: Pick<Nav, 'month' | 'setMonth'>) {
  const { data, today, t, f } = useApp()
  const y = yearView(data, yearOf(month), today)
  return (
    <section>
      <h2>{y.year === yearOf(today) ? t.yearTitle(y.year) : t.yearPlain(y.year)}</h2>
      <dl className="stats">
        <div><dt>{t.income}</dt><dd>{f.money(y.income)}</dd></div>
        <div><dt>{t.expenses}</dt><dd>{f.money(y.expense)}</dd></div>
        <div><dt>{t.saved}</dt><dd>{f.money(y.saved)}</dd>{y.rate !== null && y.rate > 0 && <dd className="sub">{t.savingsRate(f.percent(y.rate))}{y.toGoals > 0 && `, ${t.inGoalsNote(f.money(y.toGoals))}`}</dd>}</div>
      </dl>
      <YearChart months={y.months} selected={month} select={setMonth} />
      {y.projected && (
        <div className="projection">
          <h3>{t.byYearEnd}</h3>
          <dl className="stats small">
            <div><dt>{t.income}</dt><dd>{f.money(y.projected.income)}</dd></div>
            <div><dt>{t.expenses}</dt><dd>{f.money(y.projected.expense)}</dd></div>
            <div><dt>{t.projectedSaved}</dt><dd>{f.money(y.projected.saved)}</dd></div>
          </dl>
          <p className="hint">{y.projected.everyday === null ? t.projectionNoHistory : t.projectionNote(f.money(y.projected.everyday))}</p>
        </div>
      )}
    </section>
  )
}

function Categories({ month }: { month: string }) {
  const { data, today, t, f, catName } = useApp()
  const rows = categorySpend(data, month, today)
  const goals = monthTotals(data, [month], today)[0].toGoals
  const max = Math.max(1, goals, ...rows.map((r) => Math.max(r.spent + r.toCome, r.budget ?? 0)))
  return (
    <section>
      <h2>{t.whereItGoes(f.month(month))}</h2>
      {!goals && !rows.some((r) => r.spent || r.toCome) && <p className="empty">{t.noSpending}</p>}
      <ul className="cats">
        {rows.map((r) => {
          const c = data.categories.find((x) => x.id === r.category_id)!
          const total = r.spent + r.toCome, over = r.budget !== null && total > r.budget
          return (
            <li key={r.category_id}>
              <span className="cat-name"><i aria-hidden="true">{c.icon}</i>{catName(c)}</span>
              <span className="cat-sum"><b>{f.money(r.spent)}</b>{r.budget !== null && <> {t.ofBudget(f.money(r.budget))}</>}</span>
              <span className="track" aria-hidden="true">
                <i className="fill" style={{ width: `${(r.spent / max) * 100}%` }} />
                <i className="fill soon" style={{ width: `${(r.toCome / max) * 100}%` }} />
                {r.budget !== null && <i className="limit" style={{ insetInlineStart: `${(r.budget / max) * 100}%` }} />}
              </span>
              <span className="cat-note">
                {over && <b className="bad">⚠ {t.overBudget(f.money(total - r.budget!))}</b>}
                {r.toCome > 0 && <span>{t.toPay}: {f.money(r.toCome)}</span>}
                {r.usual !== null && r.usual > 0 && <span>{t.usually(f.money(r.usual))}</span>}
              </span>
            </li>
          )
        })}
        {goals > 0 && (
          <li className="to-goals">
            <span className="cat-name"><i aria-hidden="true">🎯</i>{t.savingsGoals}</span><span className="cat-sum"><b>{f.money(goals)}</b></span>
            <span className="track" aria-hidden="true"><i className="fill" style={{ width: `${(goals / max) * 100}%` }} /></span>
          </li>
        )}
      </ul>
    </section>
  )
}

function Tips() {
  const { data, today, t, f, catName } = useApp()
  const list = tips(data, today).slice(0, 5)
  const name = (id: string) => catName(data.categories.find((c) => c.id === id))
  const text = (x: Tip): string => {
    switch (x.type) {
      case 'over': return t.tipOver(name(x.category_id), f.money(x.amount))
      case 'pace': return t.tipPace(name(x.category_id), f.money(x.amount))
      case 'usual': return t.tipUsual(name(x.category_id), f.money(x.amount))
      case 'bigBills': return t.tipBig(f.money(x.amount), x.count, f.day(x.by), f.money(x.perMonth))
      case 'goals': return t.tipGoals(f.money(x.needed), f.money(x.saving))
      case 'subscriptions': return t.tipSubs(x.count, f.money(x.amount))
      case 'trim': return t.tipTrim(name(x.category_id), f.money(x.amount))
      case 'streak': return t.tipStreak(x.months)
    }
  }
  const mark = { over: '⚠️', pace: '⏱️', usual: '📈', bigBills: '🗓️', goals: '🎯', subscriptions: '📺', trim: '✂️', streak: '🌿' }
  return (
    <section className="tips">
      <h2>{t.waysToSave}</h2>
      {list.length ? <ul>{list.map((x, i) => <li key={i}><i aria-hidden="true">{mark[x.type]}</i><span>{text(x)}</span></li>)}</ul> : <p className="empty">{t.noTips}</p>}
    </section>
  )
}

function People({ month }: { month: string }) {
  const { data, t, personName } = useApp()
  return (
    <>
      <Split title={t.whoPaid} rows={spendByPerson(data, month).map((r) => ({ name: personName(r.user_id), spent: r.spent }))} />
      <Split title={t.howPaid} rows={spendByMethod(data, month).map((r) => ({ name: t.methods[r.method], spent: r.spent }))} />
    </>
  )
}

function Split({ title, rows }: { title: string; rows: { name: string; spent: number }[] }) {
  const { f } = useApp()
  const max = Math.max(1, ...rows.map((r) => r.spent))
  if (!rows.some((r) => r.spent)) return null
  return (
    <section>
      <h2>{title}</h2>
      <ul className="cats people">
        {rows.map((r) => (
          <li key={r.name}>
            <span className="cat-name">{r.name}</span><span className="cat-sum"><b>{f.money(r.spent)}</b></span>
            <span className="track" aria-hidden="true"><i className="fill" style={{ width: `${(r.spent / max) * 100}%` }} /></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
