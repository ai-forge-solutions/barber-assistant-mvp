import type { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { cleanPhone, clientKey } from '@/lib/dashboard/client-key'
import { listShopClients, readClientInput } from '@/lib/dashboard/clients'
import { getDashboardContext } from '@/lib/dashboard/context'

export async function GET() {
  const context = await getDashboardContext()
  if (context instanceof Response) return context

  try {
    return Response.json(await listShopClients(context))
  } catch (error) {
    console.error('[clients] list failed:', error)
    return Response.json({ error: 'Failed to fetch clients' }, { status: 500 })
  }
}

// POST /api/dashboard/clients
// Body: { fullName, phone, notes?, allowDuplicate? } — a client without a trujas account
export async function POST(request: NextRequest) {
  const context = await getDashboardContext()
  if (context instanceof Response) return context

  const body = await request.json()
  const { fullName, notes, phone: rawPhone } = readClientInput(body)
  const phone = cleanPhone(rawPhone)
  if (!fullName) return Response.json({ error: 'fullName is required' }, { status: 400 })
  if (!phone) return Response.json({ error: 'phone is invalid' }, { status: 400 })

  try {
    if (body.allowDuplicate !== true) {
      const existing = (await listShopClients(context)).find((client) => cleanPhone(client.phone) === phone)
      if (existing) {
        return Response.json({ error: 'phone already exists', client: { key: existing.key, fullName: existing.fullName } }, { status: 409 })
      }
    }
    const { data, error } = await supabaseAdmin
      .from('shop_clients')
      .insert({ shop_id: context.shopId, full_name: fullName, phone, notes: notes || null })
      .select('id')
      .single()
    if (error) throw error
    return Response.json({ key: clientKey('manual', data.id), fullName, phone, email: '', hasAccount: false, notes }, { status: 201 })
  } catch (error) {
    console.error('[clients] create failed:', error)
    return Response.json({ error: 'Failed to create client' }, { status: 500 })
  }
}
