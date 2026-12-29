import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { postDueRecurring, toAppError, watchHousehold } from './api'
import { localToday } from './calc'
import { formatters, strings, type Fmt, type Lang, type Strings } from './i18n'
import type { Category, Data, Member } from './types'

// Language -------------------------------------------------------------------

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Strings }>(null!)
export const useLang = () => useContext(LangContext)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const stored = localStorage.getItem('lang')
    if (stored === 'he' || stored === 'en') return stored
    return navigator.languages.some((l) => /^(he|iw)/.test(l)) ? 'he' : 'en'
  })
  useEffect(() => {
    localStorage.setItem('lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr'
    document.title = lang === 'he' ? 'קופה' : 'Kupa'
  }, [lang])
  return <LangContext value={{ lang, setLang, t: strings[lang] }}>{children}</LangContext>
}

// Household data -------------------------------------------------------------

type App = {
  data: Data; me: Member; today: string; t: Strings; f: Fmt; live: boolean
  catName: (c: Category | undefined) => string
  personName: (id: string | null) => string
  /** Runs a change; the live connection then brings it in. Returns an error message, or null when it worked. */
  act: (change: () => Promise<unknown>) => Promise<string | null>
}
const AppContext = createContext<App>(null!)
export const useApp = () => useContext(AppContext)

export type LoadState = { status: 'loading' } | { status: 'none' } | { status: 'error'; message: string; retry: () => void } | { status: 'ready'; app: App }

export function useHousehold(userId: string): LoadState {
  const { lang, t } = useLang()
  const [data, setData] = useState<Data | null | undefined>(undefined)
  const [error, setError] = useState<unknown>(null)
  const [today, setToday] = useState(localToday)
  const [live, setLive] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const broken = useRef(false)
  const retry = useCallback(() => { setError(null); setAttempt((n) => n + 1) }, [])

  useEffect(() => {
    let dead = false
    broken.current = false
    const stop = watchHousehold(userId, {
      data: (d) => { if (!dead) { setData(d); setError(null) } },
      live: (on) => { if (!dead) setLive(on) },
      error: (e) => { if (!dead) { broken.current = true; setLive(false); setError(e) } },
    })
    return () => { dead = true; stop() }
  }, [userId, attempt])

  // Record recurring items whose day has come, once the data is confirmed by the server.
  // One round at a time, so this phone never competes with itself.
  const latest = useRef(data)
  latest.current = data
  const posting = useRef(Promise.resolve())
  const recurring = data?.recurring
  useEffect(() => {
    if (!live || !recurring) return
    posting.current = posting.current
      .then(() => latest.current ? postDueRecurring(latest.current.household.id, latest.current.recurring, today) : undefined)
      .catch((e) => console.warn('Recurring items were not recorded', e))
  }, [live, recurring, today])

  // Coming back to the app: roll over to the new day, and start again if the live connection was refused.
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState !== 'visible') return
      setToday(localToday())
      if (broken.current) retry()
    }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('online', onShow)
    return () => { document.removeEventListener('visibilitychange', onShow); window.removeEventListener('online', onShow) }
  }, [retry])

  const act = useCallback(async (change: () => Promise<unknown>) => {
    try { await change(); return null } catch (e) { return strings[lang][toAppError(e).code] as string }
  }, [lang])

  return useMemo<LoadState>(() => {
    if (data) {
      const me = data.members.find((m) => m.user_id === userId)
      if (!me) return { status: 'loading' }
      const names = new Map(data.members.map((m) => [m.user_id, m.display_name]))
      return {
        status: 'ready',
        app: {
          data, me, today, t, live, act,
          f: formatters(lang, data.household.currency),
          catName: (c) => (c ? (c.name ?? t.cat[c.key ?? ''] ?? c.key ?? '') : ''),
          personName: (id) => (id ? (names.get(id) ?? '') : t.joint),
        },
      }
    }
    if (error) return { status: 'error', message: t[toAppError(error).code] as string, retry }
    return data === null ? { status: 'none' } : { status: 'loading' }
  }, [data, error, today, t, lang, live, act, userId])
}

export function AppProvider({ app, children }: { app: App; children: ReactNode }) {
  return <AppContext value={app}>{children}</AppContext>
}
