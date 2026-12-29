import { useState, type FormEvent, type ReactNode } from 'react'
import { rpc, sb, toAppError } from '../api'
import { useLang } from '../store'
import { Field, Segmented } from '../ui'

const INVITE = 'invite'
/** Keeps the code from an invite link until the person has signed up. */
export function rememberInvite() {
  const code = /^#join=([0-9A-Za-z]+)/.exec(location.hash)?.[1]
  if (!code) return
  localStorage.setItem(INVITE, code)
  history.replaceState(null, '', location.pathname)
}

function Welcome({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useLang()
  return (
    <div className="welcome">
      <div className="welcome-pitch">
        <Pot />
        <h1>{t.tagline}</h1>
        <p>{t.taglineMore}</p>
      </div>
      <div className="welcome-form">
        <button className="link lang" lang={lang === 'he' ? 'en' : 'he'} onClick={() => setLang(lang === 'he' ? 'en' : 'he')}>{lang === 'he' ? 'English' : 'עברית'}</button>
        {children}
      </div>
    </div>
  )
}
const Pot = () => <div className="pot" aria-hidden="true"><i /><i /><i /></div>

function useSubmit() {
  const { t } = useLang()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (work: () => Promise<void>) => {
    setBusy(true); setError(null)
    try { await work() } catch (e) { setError(t[toAppError(e).code] as string) }
    setBusy(false)
  }
  return { error, setError, busy, submit }
}

export function AuthScreen() {
  const { t } = useLang()
  const invited = !!localStorage.getItem(INVITE)
  const [mode, setMode] = useState<'in' | 'up'>(invited ? 'up' : 'in')
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')
  const { error, setError, busy, submit } = useSubmit()

  const go = (e: FormEvent) => {
    e.preventDefault(); setNotice('')
    void submit(async () => {
      if (mode === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        if (password.length < 8) { setError(t.errWeak); return }
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
        if (error) throw error
        if (!data.session) { setNotice(t.confirmSent); setMode('in') }
      }
    })
  }
  const forgot = () => {
    if (!email) return setError(t.enterEmailFirst)
    void submit(async () => {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
      if (error) throw error
      setNotice(t.resetSent)
    })
  }
  return (
    <Welcome>
      <form onSubmit={go}>
        <h2>{mode === 'in' ? t.signIn : t.signUp}</h2>
        <Field label={t.email}><input type="email" dir="ltr" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t.password} hint={mode === 'up' ? t.passwordHint : undefined}>
          <input type="password" dir="ltr" required autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="hint" role="status">{notice}</p>}
        <button className="btn" disabled={busy}>{mode === 'in' ? t.signIn : t.signUp}</button>
        <div className="links">
          <button type="button" className="link" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(null) }}>{mode === 'in' ? t.needAccount : t.haveAccount}</button>
          {mode === 'in' && <button type="button" className="link" onClick={forgot}>{t.forgot}</button>}
        </div>
      </form>
    </Welcome>
  )
}

export function NewPasswordScreen({ done }: { done: () => void }) {
  const { t } = useLang()
  const [password, setPassword] = useState('')
  const { error, setError, busy, submit } = useSubmit()
  return (
    <Welcome>
      <form onSubmit={(e) => { e.preventDefault(); void submit(async () => {
        if (password.length < 8) { setError(t.errWeak); return }
        const { error } = await sb.auth.updateUser({ password })
        if (error) throw error
        done()
      }) }}>
        <h2>{t.newPassword}</h2>
        <Field label={t.newPassword} hint={t.passwordHint}><input type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{t.savePassword}</button>
      </form>
    </Welcome>
  )
}

export function SetupScreen({ done }: { done: () => void }) {
  const { t } = useLang()
  const [mode, setMode] = useState<'new' | 'join'>(localStorage.getItem(INVITE) ? 'join' : 'new')
  const [me, setMe] = useState(''), [name, setName] = useState(''), [code, setCode] = useState(localStorage.getItem(INVITE) ?? '')
  const { error, busy, submit } = useSubmit()
  return (
    <Welcome>
      <form onSubmit={(e) => { e.preventDefault(); void submit(async () => {
        if (mode === 'new') await rpc('create_household', { p_name: name, p_display_name: me })
        else await rpc('join_household', { p_code: code, p_display_name: me })
        localStorage.removeItem(INVITE)
        done()
      }) }}>
        <h2>{t.welcome}</h2>
        <Segmented label={t.welcome} value={mode} options={[['new', t.startNew], ['join', t.joinExisting]]} onChange={setMode} />
        <Field label={t.yourName}><input required maxLength={40} autoComplete="given-name" value={me} onChange={(e) => setMe(e.target.value)} /></Field>
        {mode === 'new'
          ? <Field label={t.householdName}><input required maxLength={60} placeholder={t.householdPlaceholder} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          : <Field label={t.inviteCode} hint={t.joinHint}><input required dir="ltr" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></Field>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{mode === 'new' ? t.create : t.join}</button>
        <div className="links"><button type="button" className="link" onClick={() => void sb.auth.signOut()}>{t.signOut}</button></div>
      </form>
    </Welcome>
  )
}
