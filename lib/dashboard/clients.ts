import { supabaseAdmin } from '@/lib/supabase/admin'
import { clientFullName, clientPhone } from '@/lib/auth/client-profile'
import { clientKey, type ClientRef } from '@/lib/dashboard/client-key'
import type { DashboardContext } from '@/lib/dashboard/context'

export type ClientContact = { key: string; fullName: string; phone: string; email: string }

export type ClientSummary = ClientContact & {
  hasAccount: boolean
  notes: string
  appointmentCount: number
  lastAppointmentAt: string | null
  nextAppointmentAt: string | null
}

type ShopClientRow = { id: string; user_id: string | null; full_name: string | null; phone: string | null; notes: string | null }

/** Contact details of people who book with their own account. */
async function getAccountContacts(userIds: string[]): Promise<Map<string, ClientContact>> {
  const ids = [...new Set(userIds)]
  if (ids.length === 0) return new Map()

  const { data: customers, error } = await supabaseAdmin.from('customers').select('id, full_name, phone').in('id', ids)
  if (error) throw error
  const customerById = new Map((customers ?? []).map((customer) => [customer.id, customer]))

  return new Map(await Promise.all(ids.map(async (id): Promise<[string, ClientContact]> => {
    const { data } = await supabaseAdmin.auth.admin.getUserById(id)
    const user = data?.user ?? null
    const customer = customerById.get(id)
    return [id, {
      key: clientKey('account', id),
      fullName: customer?.full_name?.trim() || clientFullName(user) || user?.email || 'Cliente',
      phone: customer?.phone?.trim() || clientPhone(user) || user?.phone || '',
      email: user?.email ?? '',
    }]
  })))
}

const manualContact = (row: ShopClientRow): ClientContact => ({
  key: clientKey('manual', row.id), fullName: row.full_name ?? 'Cliente', phone: row.phone ?? '', email: '',
})

/** Adds who each appointment is for. Call only after checking the requester manages that agenda. */
export async function withClientContacts<T extends { client_id: string | null; shop_client_id?: string | null }>(
  appointments: T[]
): Promise<Array<T & { client: ClientContact | null }>> {
  const manualIds = [...new Set(appointments.flatMap((a) => a.shop_client_id ? [a.shop_client_id] : []))]
  const [accounts, manual] = await Promise.all([
    getAccountContacts(appointments.flatMap((a) => a.client_id ? [a.client_id] : [])),
    manualIds.length
      ? supabaseAdmin.from('shop_clients').select('id, user_id, full_name, phone, notes').in('id', manualIds)
      : Promise.resolve({ data: [] as ShopClientRow[], error: null }),
  ])
  if (manual.error) throw manual.error
  const manualById = new Map((manual.data ?? []).map((row) => [row.id, manualContact(row)]))

  return appointments.map((a) => ({
    ...a,
    client: (a.client_id ? accounts.get(a.client_id) : a.shop_client_id ? manualById.get(a.shop_client_id) : null) ?? null,
  }))
}

export async function listShopClients(context: DashboardContext): Promise<ClientSummary[]> {
  const [records, appointments] = await Promise.all([
    supabaseAdmin.from('shop_clients').select('id, user_id, full_name, phone, notes').eq('shop_id', context.shopId),
    context.barberIds.length
      ? supabaseAdmin
        .from('appointments')
        .select('client_id, shop_client_id, starts_at')
        .in('barber_id', context.barberIds)
        .neq('status', 'cancelled')
      : Promise.resolve({ data: [], error: null }),
  ])
  if (records.error) throw records.error
  if (appointments.error) throw appointments.error

  const now = Date.now()
  const stats = new Map<string, { count: number; last: string | null; next: string | null }>()
  for (const appointment of appointments.data ?? []) {
    const key = appointment.client_id ? clientKey('account', appointment.client_id)
      : appointment.shop_client_id ? clientKey('manual', appointment.shop_client_id) : null
    if (!key) continue
    const current = stats.get(key) ?? { count: 0, last: null, next: null }
    current.count += 1
    if (new Date(appointment.starts_at).getTime() > now) {
      if (!current.next || appointment.starts_at < current.next) current.next = appointment.starts_at
    } else if (!current.last || appointment.starts_at > current.last) {
      current.last = appointment.starts_at
    }
    stats.set(key, current)
  }

  const rows = (records.data ?? []) as ShopClientRow[]
  const notesByUser = new Map(rows.flatMap((row) => row.user_id ? [[row.user_id, row.notes ?? ''] as const] : []))
  const accounts = await getAccountContacts((appointments.data ?? []).flatMap((a) => a.client_id ? [a.client_id] : []))

  const summary = (contact: ClientContact, hasAccount: boolean, notes: string): ClientSummary => {
    const own = stats.get(contact.key)
    return {
      ...contact, hasAccount, notes,
      appointmentCount: own?.count ?? 0,
      lastAppointmentAt: own?.last ?? null,
      nextAppointmentAt: own?.next ?? null,
    }
  }

  return [
    ...[...accounts].map(([id, contact]) => summary(contact, true, notesByUser.get(id) ?? '')),
    ...rows.filter((row) => !row.user_id).map((row) => summary(manualContact(row), false, row.notes ?? '')),
  ].sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
}

/** A client of this shop, or null. Accounts count only once they have booked with a barber in this context. */
export async function findShopClient(context: DashboardContext, ref: ClientRef) {
  if (ref.kind === 'manual') {
    const { data, error } = await supabaseAdmin
      .from('shop_clients')
      .select('id, user_id, full_name, phone, notes')
      .eq('id', ref.id)
      .eq('shop_id', context.shopId)
      .maybeSingle()
    if (error) throw error
    if (!data || data.user_id) return null
    return { ...manualContact(data), hasAccount: false, notes: data.notes ?? '' }
  }

  if (context.barberIds.length === 0) return null
  const { data: booked, error } = await supabaseAdmin
    .from('appointments')
    .select('id')
    .eq('client_id', ref.id)
    .in('barber_id', context.barberIds)
    .limit(1)
  if (error) throw error
  if (!booked || booked.length === 0) return null

  const [contacts, record] = await Promise.all([
    getAccountContacts([ref.id]),
    supabaseAdmin.from('shop_clients').select('notes').eq('shop_id', context.shopId).eq('user_id', ref.id).maybeSingle(),
  ])
  if (record.error) throw record.error
  const contact = contacts.get(ref.id)
  return contact ? { ...contact, hasAccount: true, notes: record.data?.notes ?? '' } : null
}

export type ClientInput = { fullName: string; phone: unknown; notes: string }

export function readClientInput(body: Record<string, unknown>): ClientInput {
  return {
    fullName: String(body.fullName ?? '').trim().slice(0, 120),
    phone: body.phone,
    notes: String(body.notes ?? '').trim().slice(0, 1000),
  }
}
