import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signOut as authSignOut } from 'firebase/auth'
import {
  clearIndexedDbPersistence, collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer, initializeFirestore, onSnapshot, persistentLocalCache,
  persistentMultipleTabManager, query, runTransaction, serverTimestamp, terminate, Timestamp, where, type DocumentData, type Transaction as Tx,
} from 'firebase/firestore'
import { addMonths } from './calc'
import type { Strings } from './i18n'
import type { Data, Day, Member, Recurring } from './types'

const app = initializeApp({ apiKey: import.meta.env.VITE_FIREBASE_API_KEY, projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID })
export const auth = getAuth(app)
// The local cache means reopening the app downloads only what changed.
export const db = initializeFirestore(app, {
  localCache: typeof indexedDB === 'undefined' ? undefined : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})
if (import.meta.env.VITE_FIREBASE_EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

const LISTS = ['categories', 'recurring', 'transactions', 'goals', 'goal_entries'] as const
type ListName = (typeof LISTS)[number]
export type Table = 'households' | ListName

// Errors ---------------------------------------------------------------------

export class AppError extends Error {
  constructor(public code: keyof Strings) { super(code) }
}

const ERRORS: Record<string, keyof Strings> = {
  'auth/invalid-credential': 'errLogin', 'auth/user-not-found': 'errLogin', 'auth/wrong-password': 'errLogin',
  'auth/email-already-in-use': 'errExists', 'auth/weak-password': 'errWeak', 'auth/invalid-email': 'errEmailInvalid',
  'auth/too-many-requests': 'errRate', 'auth/network-request-failed': 'errOffline',
  unavailable: 'errOffline', 'deadline-exceeded': 'errOffline', 'resource-exhausted': 'errQuota',
}
export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e
  const known = ERRORS[(e as { code?: string } | null)?.code ?? '']
  if (known) return new AppError(known)
  console.error(e)
  return new AppError('errGeneric')
}

// Reading --------------------------------------------------------------------

/** Sortable text, so rows compare the same way everywhere. Keeps microseconds. */
const stamp = (t: Timestamp) => new Date(t.seconds * 1000).toISOString().slice(0, 19) + `.${String(t.nanoseconds).padStart(9, '0')}Z`
const toRow = (id: string, d: DocumentData) =>
  ({ id, ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v instanceof Timestamp ? stamp(v) : v])) }) as DocumentData & { id: string; updated_at: string }

function toMembers(d: DocumentData): Member[] {
  return Object.entries(d.members as Record<string, { display_name: string; joined_at: Timestamp }>)
    .map(([user_id, m]) => ({ user_id, display_name: m.display_name, joined_at: stamp(m.joined_at) }))
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
}

type Watcher = { data: (d: Data | null) => void; live: (on: boolean) => void; error: (e: unknown) => void }

/** Follows everything in the person's household and reports each change, whichever device made it. */
export function watchHousehold(userId: string, on: Watcher): () => void {
  const stops: (() => void)[] = []
  const parts: Partial<Data> = {}
  let following: string | null = null
  const publish = () => {
    if (!parts.household || !LISTS.every((l) => parts[l])) return
    const known = new Set(parts.recurring!.map((r) => r.id))
    on.data({ ...parts, transactions: parts.transactions!.map((t) => (t.recurring_id && !known.has(t.recurring_id) ? { ...t, recurring_id: null } : t)) } as Data)
  }
  const follow = (id: string) => {
    following = id
    const home = doc(db, 'households', id)
    stops.push(onSnapshot(home, { includeMetadataChanges: true }, (s) => {
      on.live(!s.metadata.fromCache)
      const d = s.data()
      if (!d) return
      parts.members = toMembers(d)
      const { members: _, invite: __, ...rest } = d
      parts.household = toRow(id, rest) as unknown as Data['household']
      publish()
    }, on.error))
    for (const l of LISTS) {
      stops.push(onSnapshot(collection(home, l), (s) => {
        Object.assign(parts, { [l]: s.docs.map((x) => toRow(x.id, x.data())) })
        publish()
      }, on.error))
    }
  }
  stops.push(onSnapshot(doc(db, 'users', userId), (s) => {
    const id = s.data()?.household_id as string | undefined
    if (id) { if (!following) follow(id) }
    else if (s.metadata.fromCache) on.error(new AppError('errOffline'))
    else on.data(null)
  }, on.error))
  return () => stops.forEach((stop) => stop())
}

// Writing --------------------------------------------------------------------

// Every change is a server transaction: it either reaches the server or fails right away, and never waits unsent on the phone.
async function change<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AppError('errOffline')
  return runTransaction(db, work)
}

const place = (household: string, table: Table, id: string) => (table === 'households' ? doc(db, 'households', id) : doc(db, 'households', household, table, id))

const DEFAULTS: Record<ListName, () => Record<string, unknown>> = {
  categories: () => ({ key: null, name: null, monthly_budget: null, sort: 100, archived: false }),
  recurring: () => ({ paid_by: null, method: 'credit_card', every_months: 1, occurrences: null, posted: 0, active: true }),
  transactions: () => ({ note: '', paid_by: null, method: 'credit_card', planned: false, recurring_id: null, created_at: serverTimestamp() }),
  goals: () => ({ target_date: null, created_at: serverTimestamp() }),
  goal_entries: () => ({ created_by: auth.currentUser?.uid ?? null }),
}

export async function insert(household: string, table: ListName, row: Record<string, unknown>): Promise<string> {
  const ref = doc(collection(db, 'households', household, table))
  await change(async (tx) => { tx.set(ref, { ...DEFAULTS[table](), ...row, updated_at: serverTimestamp() }) })
  return ref.id
}

/** Saves only if nobody else changed the row since we loaded it. */
export const update = (household: string, table: Table, seen: { id: string; updated_at: string }, patch: Record<string, unknown>) =>
  change(async (tx) => {
    const ref = place(household, table, seen.id)
    const now = (await tx.get(ref)).data()
    if (!now || stamp(now.updated_at) !== seen.updated_at) throw new AppError('errConflict')
    tx.update(ref, { ...patch, updated_at: serverTimestamp() })
  })

export async function remove(household: string, table: 'transactions' | 'goals' | 'goal_entries', id: string) {
  // A goal takes its deposits with it.
  const refs = table === 'goals' ? (await getDocsFromServer(query(collection(db, 'households', household, 'goal_entries'), where('goal_id', '==', id)))).docs.map((d) => d.ref) : []
  refs.push(place(household, table, id))
  for (let i = 0; i < refs.length; i += 400) await change(async (tx) => { refs.slice(i, i + 400).forEach((r) => tx.delete(r)) })
}

export const renameMe = (household: string, me: Member, display_name: string) =>
  change(async (tx) => { tx.update(doc(db, 'households', household), { [`members.${me.user_id}.display_name`]: display_name, updated_at: serverTimestamp() }) })

// Household ------------------------------------------------------------------

const BUILT_IN: Record<'expense' | 'income', [key: string, icon: string][]> = {
  expense: [
    ['housing', '🏠'], ['bills', '💡'], ['groceries', '🛒'], ['eating_out', '🍽️'], ['transport', '🚗'], ['health', '💊'], ['kids', '🧸'], ['insurance', '☂️'],
    ['communication', '📱'], ['subscriptions', '📺'], ['clothing', '👕'], ['fun', '🎬'], ['travel', '✈️'], ['gifts', '🎁'], ['personal', '💇'], ['other_expense', '📦'],
  ],
  income: [['salary', '💼'], ['bonus', '✨'], ['benefits', '🏛️'], ['other_income', '🪙']],
}

const myId = () => {
  if (!auth.currentUser) throw new AppError('errGeneric')
  return auth.currentUser.uid
}

export async function createHousehold(name: string, displayName: string): Promise<string> {
  const uid = myId(), home = doc(collection(db, 'households'))
  await change(async (tx) => {
    tx.set(doc(db, 'users', uid), { household_id: home.id })
    tx.set(home, {
      name: name.trim(), currency: 'ILS', monthly_savings_target: 0, invite: null, updated_at: serverTimestamp(),
      members: { [uid]: { display_name: displayName.trim(), joined_at: serverTimestamp() } },
    })
    let sort = 0
    for (const kind of ['expense', 'income'] as const) {
      // The key is also the id, so a built-in category can't exist twice.
      for (const [key, icon] of BUILT_IN[kind]) tx.set(doc(home, 'categories', key), { ...DEFAULTS.categories(), kind, key, icon, sort: ++sort, updated_at: serverTimestamp() })
    }
  })
  return home.id
}

/** Makes a code that works once within 7 days, and cancels the previous one. */
export async function createInvite(household: string): Promise<string> {
  // 80 random bits, so codes can't be guessed.
  const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  const home = doc(db, 'households', household)
  await change(async (tx) => {
    const old = (await tx.get(home)).data()?.invite?.code as string | undefined
    if (old) tx.delete(doc(db, 'invites', old))
    tx.set(doc(db, 'invites', code), { household_id: household })
    tx.update(home, { invite: { code, created_at: serverTimestamp() }, updated_at: serverTimestamp() })
  })
  return code
}

export async function joinHousehold(typed: string, displayName: string): Promise<string> {
  const uid = myId(), code = typed.replace(/[^0-9A-Za-z]/g, '').toUpperCase()
  if (!code) throw new AppError('bad_code')
  try {
    return await change(async (tx) => {
      const invite = doc(db, 'invites', code), id = (await tx.get(invite)).data()?.household_id as string | undefined
      if (!id) throw new AppError('bad_code')
      tx.update(doc(db, 'households', id), {
        [`members.${uid}`]: { display_name: displayName.trim(), joined_at: serverTimestamp(), code }, invite: null, updated_at: serverTimestamp(),
      })
      tx.set(doc(db, 'users', uid), { household_id: id })
      tx.delete(invite)
      return id
    })
  } catch (e) {
    // The access rules refuse an expired code.
    throw (e as { code?: string }).code === 'permission-denied' ? new AppError('bad_code') : e
  }
}

// Recurring items ------------------------------------------------------------

const isDue = (r: Recurring, today: Day) => r.active && (r.occurrences === null || r.posted < r.occurrences) && addMonths(r.start_date, r.posted * r.every_months) <= today
const STEP = 10

/** Turns recurring items whose day has come into transactions. Safe from both phones at once: the counter and the fixed ids mean each one is recorded once. */
export async function postDueRecurring(household: string, items: Recurring[], today: Day) {
  for (const item of items) {
    if (!isDue(item, today)) continue
    const ref = place(household, 'recurring', item.id)
    let more = true
    while (more) {
      let readAt: number | null = null
      more = await change(async (tx) => {
        const d = (await tx.get(ref)).data()
        if (!d) return false
        readAt = d.posted
        const r = toRow(item.id, d) as unknown as Recurring
        let n = 0
        for (; n < STEP && isDue(r, today); n++, r.posted++) {
          tx.set(place(household, 'transactions', `${r.id}_${r.posted}`), {
            ...DEFAULTS.transactions(), kind: r.kind, amount: r.amount, category_id: r.category_id, date: addMonths(r.start_date, r.posted * r.every_months),
            note: r.name, paid_by: r.paid_by, method: r.method, recurring_id: r.id, updated_at: serverTimestamp(),
          })
        }
        if (n) tx.update(ref, { posted: r.posted, updated_at: serverTimestamp() })
        return n === STEP
      }).catch(async (e) => {
        // When the other phone records the same payment first, the rules refuse ours. Look again and carry on from there.
        if (e.code === 'permission-denied' && (await getDocFromServer(ref)).data()?.posted !== readAt) return true
        throw e
      })
    }
  }
}

export async function signOut() {
  await authSignOut(auth)
  // Leave no copy of the household's money on a shared computer. Another open tab can hold the cache; then it stays until that tab signs out.
  await terminate(db).then(() => clearIndexedDbPersistence(db)).catch(() => {})
  location.reload()
}
