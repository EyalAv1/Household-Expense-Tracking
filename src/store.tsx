import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { loadAll, loadHousehold, loadList, rpc, sb, toAppError, type ListName } from './api'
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
  /** Runs a change, then reloads what it touched. Returns an error message, or null when it worked. */
  act: (change: () => Promise<unknown>) => Promise<string | null>
  reload: () => Promise<void>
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
  // Only the newest load of each table may write, so a slow old response can't undo a newer one.
  const versions = useRef<Record<string, number>>({})

  const reload = useCallback(async () => {
    const v = (versions.current.all = (versions.current.all ?? 0) + 1)
    try {
      const day = localToday()
      setToday(day)
      await rpc('post_due_recurring', { p_today: day })
      const next = await loadAll()
      if (versions.current.all === v) { setData(next); setError(null) }
    } catch (e) {
      if (versions.current.all === v) setError(e)
    }
  }, [])

  const reloadTable = useCallback(async (table: ListName | 'households') => {
    const v = (versions.current[table] = (versions.current[table] ?? 0) + 1)
    const all = versions.current.all
    try {
      const value = table === 'households' ? await loadHousehold() : await loadList(table)
      if (versions.current[table] !== v) return
      if (versions.current.all !== all) return void reload()
      if (value) setData((d) => d && { ...d, [table === 'households' ? 'household' : table]: value })
    } catch { /* the next event or reconnect reloads it */ }
  }, [reload])

  useEffect(() => { setData(undefined); void reload() }, [userId, reload])

  // Live updates from the other person's device.
  const householdId = data?.household.id
  useEffect(() => {
    if (!householdId) return
    const timers: Record<string, ReturnType<typeof setTimeout>> = {}
    const channel = sb.channel(`household:${householdId}`, { config: { private: true } })
      .on('broadcast', { event: 'changed' }, ({ payload }) => {
        clearTimeout(timers[payload.table])
        timers[payload.table] = setTimeout(() => void reloadTable(payload.table), 120)
      })
    let dead = false, joined = false
    void sb.realtime.setAuth().then(() => {
      if (dead) return
      channel.subscribe((status) => {
        if (dead) return
        setLive(status === 'SUBSCRIBED')
        // After a dropped connection, fetch whatever was missed.
        if (status === 'SUBSCRIBED') { if (joined) void reload(); joined = true }
      })
    })
    return () => { dead = true; Object.values(timers).forEach(clearTimeout); void sb.removeChannel(channel) }
  }, [householdId, reload, reloadTable])

  // Coming back to the app: catch up, and roll over to the new day if needed.
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === 'visible') void reload() }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('online', onShow)
    return () => { document.removeEventListener('visibilitychange', onShow); window.removeEventListener('online', onShow) }
  }, [reload])

  const act = useCallback(async (change: () => Promise<unknown>) => {
    let failure: string | null = null
    try { await change() } catch (e) { failure = strings[lang][toAppError(e).code] as string }
    await reload()
    return failure
  }, [reload, lang])

  return useMemo<LoadState>(() => {
    if (data) {
      const me = data.members.find((m) => m.user_id === userId)
      if (!me) return { status: 'loading' }
      const names = new Map(data.members.map((m) => [m.user_id, m.display_name]))
      return {
        status: 'ready',
        app: {
          data, me, today, t, live, act, reload,
          f: formatters(lang, data.household.currency),
          catName: (c) => (c ? (c.name ?? t.cat[c.key ?? ''] ?? c.key ?? '') : ''),
          personName: (id) => (id ? (names.get(id) ?? '') : t.joint),
        },
      }
    }
    if (error) return { status: 'error', message: t[toAppError(error).code] as string, retry: () => { setError(null); void reload() } }
    return data === null ? { status: 'none' } : { status: 'loading' }
  }, [data, error, today, t, lang, live, act, reload, userId])
}

export function AppProvider({ app, children }: { app: App; children: ReactNode }) {
  return <AppContext value={app}>{children}</AppContext>
}
