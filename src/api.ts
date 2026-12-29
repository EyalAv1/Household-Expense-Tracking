import { createClient, type AuthError } from '@supabase/supabase-js'
import type { Data, Member } from './types'
import type { Strings } from './i18n'

export const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY)

export type Table = 'households' | 'categories' | 'recurring' | 'transactions' | 'goals' | 'goal_entries'
const LISTS = ['members', 'categories', 'recurring', 'transactions', 'goals', 'goal_entries'] as const
export type ListName = (typeof LISTS)[number]

export class AppError extends Error {
  constructor(public code: keyof Strings) { super(code) }
}

const SERVER_CODES = ['bad_code', 'household_not_empty', 'already_in_household'] as const

export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e
  const { message = '', code = '', name = '' } = (e ?? {}) as Partial<AuthError> & { code?: string }
  const known = SERVER_CODES.find((c) => message.includes(c))
  if (known) return new AppError(known)
  if (code === 'invalid_credentials') return new AppError('errLogin')
  if (code === 'user_already_exists' || code === 'email_exists') return new AppError('errExists')
  if (code === 'weak_password') return new AppError('errWeak')
  if (code === 'email_not_confirmed') return new AppError('errNotConfirmed')
  if (code.startsWith('over_')) return new AppError('errRate')
  if (code === 'email_address_not_authorized' || /sending .*email/i.test(message)) return new AppError('errEmailSend')
  if (code === 'email_address_invalid' || code === 'validation_failed') return new AppError('errEmailInvalid')
  if (/fetch|network/i.test(message) || name === 'AuthRetryableFetchError') return new AppError('errOffline')
  console.error(e)
  return new AppError('errGeneric')
}

const PAGE = 1000
export async function loadList<K extends ListName>(table: K): Promise<Data[K]> {
  const key = table === 'members' ? 'user_id' : 'id'
  const rows: unknown[] = []
  // The server returns at most 1,000 rows per request.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(table).select('*').order(key).range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows as Data[K]
}

export async function loadHousehold(): Promise<Data['household'] | null> {
  const { data, error } = await sb.from('households').select('*').maybeSingle()
  if (error) throw error
  return data
}

export async function loadAll(): Promise<Data | null> {
  const household = await loadHousehold()
  if (!household) return null
  const lists = await Promise.all(LISTS.map(async (t) => [t, await loadList(t)] as const))
  return { household, ...Object.fromEntries(lists) } as Data
}

export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await sb.rpc(fn, args)
  if (error) throw error
  return data as T
}

export async function insert(table: Table, row: Record<string, unknown>) {
  const { error } = await sb.from(table).insert(row)
  if (error) throw error
}

/** Saves only if nobody else changed the row since we loaded it. */
export async function update(table: Table, seen: { id: string; updated_at: string }, patch: Record<string, unknown>) {
  const { data, error } = await sb.from(table).update(patch).eq('id', seen.id).eq('updated_at', seen.updated_at).select('id')
  if (error) throw error
  if (!data.length) throw new AppError('errConflict')
}

export async function renameMe(me: Member, display_name: string) {
  const { error } = await sb.from('members').update({ display_name }).eq('user_id', me.user_id)
  if (error) throw error
}

export async function remove(table: Table, id: string) {
  const { error } = await sb.from(table).delete().eq('id', id)
  if (error) throw error
}
