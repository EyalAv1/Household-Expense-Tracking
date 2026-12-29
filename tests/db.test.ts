// Runs against the local Supabase stack: npx supabase start && npm run test:db
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, expect, it } from 'vitest'
import { addDays, addMonths, localToday } from '../src/calc'

const url = 'http://127.0.0.1:54321', key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const today = localToday(new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00'))
async function person(name: string) {
  const c = createClient(url, key, { auth: { persistSession: false } })
  const { error } = await c.auth.signUp({ email: `${name}-${crypto.randomUUID()}@example.com`, password: 'password-1' })
  if (error) throw error
  return c
}
const ok = async <T>(p: PromiseLike<{ data: T; error: { message: string } | null }>) => { const r = await p; if (r.error) throw new Error(r.error.message); return r.data! }
const catOf = async (c: SupabaseClient, k: string) => (await ok(c.from('categories').select('id').eq('key', k).single())).id as string

let a: SupabaseClient, b: SupabaseClient, stranger: SupabaseClient, home: string, code: string
beforeAll(async () => {
  [a, b, stranger] = await Promise.all([person('a'), person('b'), person('s')])
  home = await ok(a.rpc('create_household', { p_name: 'Levi', p_display_name: 'A' }))
  await ok(stranger.rpc('create_household', { p_name: 'Other', p_display_name: 'S' }))
  await ok(b.rpc('create_household', { p_name: 'By mistake', p_display_name: 'B' }))
  code = await ok(a.rpc('create_invite'))
  await ok(b.rpc('join_household', { p_code: code.toLowerCase(), p_display_name: 'B' }))
})

it('the partner joins the same household, even after opening an empty one', async () => {
  expect(await ok(b.from('households').select('id'))).toEqual([{ id: home }])
  expect(await ok(a.from('members').select('user_id'))).toHaveLength(2)
})
it('an invite works once', async () => {
  const { error } = await stranger.rpc('join_household', { p_code: code, p_display_name: 'S' })
  expect(error?.message).toBe('bad_code')
})
it('both partners read and edit the same entries, and a stranger sees and changes nothing', async () => {
  const row = await ok(a.from('transactions').insert({ kind: 'expense', amount: 50, category_id: await catOf(a, 'groceries'), date: today, method: 'cash' }).select().single())
  expect(await ok(b.from('transactions').update({ amount: 60 }).eq('id', row.id).select('amount,method'))).toEqual([{ amount: 60, method: 'cash' }])
  for (const t of ['households', 'members', 'categories', 'transactions']) {
    const rows = await ok(stranger.from(t).select('*'))
    expect(rows.some((r: Record<string, unknown>) => r.household_id === home || r.id === home)).toBe(false)
  }
  expect(await ok(stranger.from('transactions').update({ amount: 1 }).eq('id', row.id).select())).toEqual([])
  expect(await ok(stranger.from('transactions').delete().eq('id', row.id).select())).toEqual([])
})
it('a stranger cannot write into the household or use its categories', async () => {
  const theirs = await catOf(a, 'groceries'), mine = await catOf(stranger, 'groceries')
  const base = { kind: 'expense', amount: 1, date: today }
  expect((await stranger.from('transactions').insert({ ...base, category_id: mine, household_id: home })).error).toBeTruthy()
  expect((await stranger.from('transactions').insert({ ...base, category_id: theirs })).error).toBeTruthy()
  expect((await stranger.from('members').insert({ household_id: home, display_name: 'x', user_id: (await stranger.auth.getUser()).data.user!.id })).error).toBeTruthy()
  expect((await stranger.from('members').update({ household_id: home }).eq('display_name', 'S')).error).toBeTruthy()
})
it('someone not signed in gets nothing', async () => {
  const anon = createClient(url, key, { auth: { persistSession: false } })
  expect((await anon.from('transactions').select('*')).error).toBeTruthy()
  expect((await anon.rpc('create_household', { p_name: 'x', p_display_name: 'x' })).error).toBeTruthy()
})
it('recurring items post once even when both phones ask at the same moment', async () => {
  const cat = await catOf(a, 'housing'), start = addMonths(today, -2)
  const r = await ok(a.from('recurring').insert({ kind: 'expense', name: 'Rent', amount: 4000, category_id: cat, start_date: start, method: 'direct_debit' }).select().single())
  await Promise.all([a, b, a, b].map((c) => ok(c.rpc('post_due_recurring', { p_today: today }))))
  const posted = await ok(a.from('transactions').select('date,method').eq('recurring_id', r.id).order('date'))
  expect(posted).toEqual([0, 1, 2].map((n) => ({ date: addMonths(start, n), method: 'direct_debit' })))
  // A deleted payment stays deleted.
  await ok(a.from('transactions').delete().eq('recurring_id', r.id).select())
  await ok(a.rpc('post_due_recurring', { p_today: today }))
  expect(await ok(a.from('transactions').select('id').eq('recurring_id', r.id))).toEqual([])
})
it('installments stop after the last one, and a wrong phone clock cannot post far ahead', async () => {
  const cat = await catOf(a, 'housing')
  const add = (start_date: string, occurrences: number | null) => ok(a.from('recurring').insert({ kind: 'expense', name: 'x', amount: 10, category_id: cat, start_date, occurrences }).select().single())
  const done = await add(addMonths(today, -6), 3), later = await add(addDays(today, 5), null)
  await ok(a.rpc('post_due_recurring', { p_today: '2099-01-01' }))
  expect(await ok(a.from('transactions').select('id').eq('recurring_id', done.id))).toHaveLength(3)
  expect(await ok(a.from('transactions').select('id').eq('recurring_id', later.id))).toHaveLength(0)
})
it('live updates reach the partner and never a stranger', async () => {
  const listen = async (c: SupabaseClient) => {
    const seen: string[] = []
    await c.realtime.setAuth()
    const status = await new Promise<string>((done) => c.channel(`household:${home}`, { config: { private: true } })
      .on('broadcast', { event: 'changed' }, ({ payload }) => { seen.push(payload.table) }).subscribe((s) => done(s)))
    return { seen, status }
  }
  const [partner, outsider] = await Promise.all([listen(b), listen(stranger)])
  expect(partner.status).toBe('SUBSCRIBED')
  expect(outsider.status).not.toBe('SUBSCRIBED')
  const g = await ok(a.from('goals').insert({ name: 'Trip', target: 100 }).select().single())
  await ok(a.from('goals').delete().eq('id', g.id).select())
  await expect.poll(() => partner.seen.filter((t) => t === 'goals').length, { timeout: 5000 }).toBe(2)
  expect(outsider.seen).toEqual([])
}, 20000)
