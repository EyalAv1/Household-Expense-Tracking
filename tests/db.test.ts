// Runs the app's own data code against the local emulators and the real access rules: npm run test:db
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { beforeAll, expect, it, vi } from 'vitest'
import { addDays, addMonths, localToday } from '../src/calc'
import type { Data, Recurring } from '../src/types'

// Each person gets their own copy of the app, as on two phones.
vi.mock('firebase/app', async (original) => {
  const real = await original<typeof import('firebase/app')>()
  return { ...real, initializeApp: (config: object) => real.initializeApp(config, crypto.randomUUID()) }
})
vi.stubEnv('VITE_FIREBASE_API_KEY', 'demo')
vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'demo-kupa')
vi.stubEnv('VITE_FIREBASE_EMULATOR', '1')

const today = localToday(new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00'))
async function visitor() {
  vi.resetModules()
  return import('../src/api')
}
async function person() {
  const api = await visitor()
  await createUserWithEmailAndPassword(api.auth, `${crypto.randomUUID()}@example.com`, 'password-1')
  const uid = api.auth.currentUser!.uid
  const seen: { data?: Data | null; error?: unknown } = {}
  const watch = () => api.watchHousehold(uid, { data: (d) => { seen.data = d }, live: () => {}, error: (e) => { seen.error = e } })
  return { ...api, uid, seen, watch }
}
type Person = Awaited<ReturnType<typeof person>>
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' })
const rows = async (p: Person, table: string, field: string, value: string) =>
  (await getDocs(query(collection(p.db, 'households', home, table), where(field, '==', value)))).docs.map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown> & { id: string })
const shopping = (more = {}) => ({ kind: 'expense', amount: 50, category_id: 'groceries', date: today, method: 'cash', ...more })

let a: Person, b: Person, stranger: Person, home: string, code: string
beforeAll(async () => {
  a = await person(); b = await person(); stranger = await person()
  home = await a.createHousehold('Levi', 'A')
  await stranger.createHousehold('Other', 'S')
  const old = await a.createInvite(home)
  code = await a.createInvite(home)
  await expect(b.joinHousehold(old, 'B')).rejects.toMatchObject({ code: 'bad_code' })
  await b.joinHousehold(` ${code.toLowerCase()} `, 'B')
  a.watch(); b.watch()
  await vi.waitUntil(() => b.seen.data?.members.length === 2 && a.seen.data?.members.length === 2, 5000)
}, 30000)

it('the partner joins the same household and gets the built-in categories', async () => {
  expect(b.seen.data!.household.id).toBe(home)
  expect(b.seen.data!.members.map((m) => m.display_name)).toEqual(['A', 'B'])
  expect(b.seen.data!.categories).toHaveLength(20)
})
it('someone new has no household yet', async () => {
  const c = await person(); c.watch()
  await expect.poll(() => c.seen.data, { timeout: 5000 }).toBe(null)
  // An invite works once.
  await expect(c.joinHousehold(code, 'C')).rejects.toMatchObject({ code: 'bad_code' })
})
it('an expired code is refused, and a household cannot be joined by editing it directly', async () => {
  const c = await person(), fresh = await a.createInvite(home), ref = doc(c.db, 'households', home)
  const join = (code: unknown) => {
    const batch = writeBatch(c.db)
    batch.update(ref, { [`members.${c.uid}`]: { display_name: 'C', joined_at: serverTimestamp(), code }, invite: null, updated_at: serverTimestamp() })
    batch.set(doc(c.db, 'users', c.uid), { household_id: home })
    return batch.commit()
  }
  await denied(join('0'.repeat(20)))
  await denied(getDoc(ref))
  await denied(getDocs(collection(c.db, 'invites')))
  await denied(setDoc(doc(c.db, 'users', c.uid), { household_id: home }))
  // Age the invite with the emulator's owner access, which skips the rules.
  const eightDaysAgo = new Date(Date.now() - 8 * 86_400_000).toISOString()
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-kupa/databases/(default)/documents/households/${home}?updateMask.fieldPaths=invite.created_at`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { invite: { mapValue: { fields: { created_at: { timestampValue: eightDaysAgo } } } } } }),
  })
  expect(r.status).toBe(200)
  expect((await getDoc(doc(a.db, 'households', home))).data()!.invite.code).toBe(fresh)
  await expect(c.joinHousehold(fresh, 'C')).rejects.toMatchObject({ code: 'bad_code' })
  // The same code works while it is fresh, so it was the age that failed.
  await c.joinHousehold(await a.createInvite(home), 'C')
})
it('a change shows up live for the partner, and an edit to an outdated version is refused', async () => {
  const id = await a.insert(home, 'transactions', shopping())
  const find = (p: Person) => p.seen.data!.transactions.find((t) => t.id === id)
  await expect.poll(() => find(b)?.amount, { timeout: 5000 }).toBe(50)
  await expect.poll(() => find(a)?.amount, { timeout: 5000 }).toBe(50)
  const seen = find(a)!
  await b.update(home, 'transactions', find(b)!, { amount: 60 })
  await expect(a.update(home, 'transactions', seen, { amount: 70 })).rejects.toMatchObject({ code: 'errConflict' })
  await expect.poll(() => find(a)?.amount, { timeout: 5000 }).toBe(60)
  await b.remove(home, 'transactions', id)
  await expect.poll(() => find(a), { timeout: 5000 }).toBe(undefined)
})
it('a stranger can read and change nothing', async () => {
  const id = await a.insert(home, 'transactions', shopping())
  const mine = doc(stranger.db, 'households', home), entry = doc(mine, 'transactions', id)
  await denied(getDoc(mine))
  for (const t of ['categories', 'recurring', 'transactions', 'goals', 'goal_entries']) await denied(getDocs(collection(mine, t)))
  await denied(getDoc(doc(stranger.db, 'users', a.uid)))
  await denied(stranger.insert(home, 'transactions', shopping()))
  await denied(updateDoc(entry, { amount: 1, updated_at: serverTimestamp() }))
  await denied(deleteDoc(entry))
  await denied(updateDoc(mine, { [`members.${stranger.uid}`]: { display_name: 'S', joined_at: serverTimestamp() }, updated_at: serverTimestamp() }))
})
it('someone not signed in gets nothing', async () => {
  const anyone = await visitor()
  await denied(getDoc(doc(anyone.db, 'households', home)))
  await denied(getDoc(doc(anyone.db, 'invites', code)))
  await denied(anyone.insert(home, 'transactions', shopping()))
})
it('members can rename themselves, but not remove or rename each other', async () => {
  const b2 = b.seen.data!.members.find((m) => m.user_id === b.uid)!
  await b.renameMe(home, b2, 'Dana')
  await expect.poll(() => a.seen.data!.members.map((m) => m.display_name), { timeout: 5000 }).toContain('Dana')
  await denied(a.renameMe(home, b2, 'X'))
  const now = (await getDoc(doc(a.db, 'households', home))).data()!
  const alone = { members: { [a.uid]: now.members[a.uid] }, updated_at: serverTimestamp() }
  await denied(runTransaction(a.db, async (tx) => { tx.update(doc(a.db, 'households', home), alone) }))
})
it('settings save, and bad records are refused', async () => {
  await a.update(home, 'households', a.seen.data!.household, { monthly_savings_target: 4500.5, currency: 'EUR' })
  const groceries = a.seen.data!.categories.find((c) => c.id === 'groceries')!
  await a.update(home, 'categories', groceries, { monthly_budget: 2200 })
  await a.insert(home, 'categories', { kind: 'expense', name: 'Pets', icon: '🐶' })
  for (const bad of [{ amount: 0 }, { amount: '5' }, { kind: 'income' }, { category_id: 'nope' }, { date: '2026-13-01' }, { method: 'barter' }, { paid_by: stranger.uid }, { extra: 1 }]) {
    await denied(a.insert(home, 'transactions', shopping(bad)))
  }
})
it('recurring items are recorded once even when both phones ask at the same moment', async () => {
  const start = addMonths(today, -13)
  const id = await a.insert(home, 'recurring', { kind: 'expense', name: 'Rent', amount: 4000, category_id: 'housing', start_date: start, method: 'direct_debit' })
  const item = { id, start_date: start, every_months: 1, occurrences: null, posted: 0, active: true } as Recurring
  await Promise.all([a, b, a, b].map((p) => p.postDueRecurring(home, [item], today)))
  const posted = await rows(a, 'transactions', 'recurring_id', id)
  expect(posted.map((t) => t.date).sort()).toEqual(Array.from({ length: 14 }, (_, n) => addMonths(start, n)))
  expect(new Set(posted.map((t) => t.method))).toEqual(new Set(['direct_debit']))
  // A deleted payment stays deleted.
  await b.remove(home, 'transactions', posted[0].id)
  await a.postDueRecurring(home, [item], today)
  expect(await rows(a, 'transactions', 'recurring_id', id)).toHaveLength(13)
}, 20000)
it('installments stop after the last one, and a wrong phone clock cannot record far ahead', async () => {
  const add = async (start_date: string, occurrences: number | null) =>
    ({ id: await a.insert(home, 'recurring', { kind: 'expense', name: 'x', amount: 10, category_id: 'housing', start_date, occurrences }), start_date, every_months: 1, occurrences, posted: 0, active: true }) as Recurring
  const done = await add(addMonths(today, -6), 3), later = await add(addDays(today, 5), null)
  await a.postDueRecurring(home, [done], today)
  expect(await rows(a, 'transactions', 'recurring_id', done.id)).toHaveLength(3)
  await denied(a.postDueRecurring(home, [later], '2099-01-01'))
  expect(await rows(a, 'transactions', 'recurring_id', later.id)).toHaveLength(0)
}, 20000)
it('deleting a goal takes its deposits with it', async () => {
  const goal_id = await a.insert(home, 'goals', { name: 'Trip', icon: '✈️', target: 100 })
  await b.insert(home, 'goal_entries', { goal_id, amount: 30, date: today })
  await a.insert(home, 'goal_entries', { goal_id, amount: -10, date: today })
  expect((await rows(a, 'goal_entries', 'goal_id', goal_id)).map((e) => e.created_by).sort()).toEqual([a.uid, b.uid].sort())
  await a.remove(home, 'goals', goal_id)
  expect(await rows(a, 'goal_entries', 'goal_id', goal_id)).toEqual([])
  await denied(a.insert(home, 'goal_entries', { goal_id, amount: 5, date: today }))
})
