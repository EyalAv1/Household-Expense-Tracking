import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { sb } from './api'
import { monthOf } from './calc'
import { EntryDialog, type EntryDraft } from './EntryDialog'
import { Ahead } from './pages/Ahead'
import { AuthScreen, NewPasswordScreen, rememberInvite, SetupScreen } from './pages/Auth'
import { Goals } from './pages/Goals'
import { History } from './pages/History'
import { Overview } from './pages/Overview'
import { Settings } from './pages/Settings'
import { AppProvider, useApp, useHousehold, useLang } from './store'

rememberInvite()

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [recovering, setRecovering] = useState(false)
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  const { t } = useLang()
  if (session === undefined) return <p className="center" role="status">{t.loading}</p>
  if (!session) return <AuthScreen />
  if (recovering) return <NewPasswordScreen done={() => setRecovering(false)} />
  return <Household key={session.user.id} userId={session.user.id} />
}

function Household({ userId }: { userId: string }) {
  const { t } = useLang()
  const [version, setVersion] = useState(0)
  const state = useHousehold(userId)
  if (state.status === 'loading') return <p className="center" role="status">{t.loading}</p>
  if (state.status === 'error') return <div className="center"><p role="alert">{state.message}</p><button className="btn" onClick={state.retry}>{t.reload}</button></div>
  if (state.status === 'none') return <SetupScreen key={version} done={() => { setVersion(version + 1); location.reload() }} />
  return <AppProvider app={state.app}><Main /></AppProvider>
}

const TABS = ['overview', 'history', 'ahead', 'goals', 'settings'] as const
type Tab = (typeof TABS)[number]
const tabFromHash = (): Tab => TABS.find((x) => `#${x}` === location.hash) ?? 'overview'

function Main() {
  const { data, today, t, live } = useApp()
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [month, setMonth] = useState(monthOf(today))
  const [entry, setEntry] = useState<EntryDraft | null>(null)
  useEffect(() => {
    const onHash = () => { setTab(tabFromHash()); scrollTo(0, 0) }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  const nav = { month, setMonth, openEntry: setEntry }
  return (
    <div className="shell">
      <header className="top">
        <a className="brand" href="#overview">{data.household.name}</a>
        <nav className="tabs" aria-label={data.household.name}>
          {TABS.map((x) => <a key={x} href={`#${x}`} aria-current={x === tab ? 'page' : undefined}><TabIcon name={x} /><span>{t[x]}</span></a>)}
        </nav>
        <span className={`live ${live ? 'on' : ''}`} role="status">{live ? t.live : t.reconnecting}</span>
      </header>
      <main>
        {tab === 'overview' && <Overview {...nav} />}
        {tab === 'history' && <History {...nav} />}
        {tab === 'ahead' && <Ahead {...nav} />}
        {tab === 'goals' && <Goals />}
        {tab === 'settings' && <Settings />}
      </main>
      {tab !== 'settings' && tab !== 'goals' && (
        <button className="fab" onClick={() => setEntry({})}><span aria-hidden="true">+</span>{t.add}</button>
      )}
      {entry && <EntryDialog draft={entry} close={() => setEntry(null)} />}
    </div>
  )
}

export type Nav = { month: string; setMonth: (m: string) => void; openEntry: (d: EntryDraft) => void }

const PATHS: Record<Tab, string> = {
  overview: 'M4 13h4v7H4zM10 4h4v16h-4zM16 9h4v11h-4z',
  history: 'M5 6h14M5 12h14M5 18h9',
  ahead: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  goals: 'M6 21V4h11l-2.5 4L17 12H6',
  settings: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.5v5M9 13.5v5',
}
const TabIcon = ({ name }: { name: Tab }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
