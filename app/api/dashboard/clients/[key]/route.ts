import type { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { cleanPhone, parseClientKey } from '@/lib/dashboard/client-key'
import { findShopClient, readClientInput } from '@/lib/dashboard/clients'
import { getDashboardContext } from '@/lib/dashboard/context'

type RouteProps = { params: Promise<{ key: string }> }

async function load(params: RouteProps['params']) {
  const context = await getDashboardContext()
  if (context instanceof Response) return context
  const ref = parseClientKey((await params).key)
  const client = ref && await findShopClient(context, ref)
  if (!ref || !client) return Response.json({ error: 'Client not found' }, { status: 404 })
  return { context, ref, client }
}

function failed(action: string, error: unknown) {
  console.error(`[clients] ${action} failed:`, error)
  return Response.json({ error: `Failed to ${action} client` }, { status: 500 })
}

export async function GET(_request: NextRequest, { params }: RouteProps) {
  try {
    const found = await load(params)
    if (found instanceof Response) return found
    const { context, ref, client } = found

    const { data, error } = await supabaseAdmin
      .from('appointments')
      .select('id, starts_at, ends_at, status, service:service_id ( name, duration_min, price ), barber:barber_id ( display_name )')
      .eq(ref.kind === 'account' ? 'client_id' : 'shop_client_id', ref.id)
      .in('barber_id', context.barberIds)
      .order('starts_at', { ascending: false })
      .limit(50)
    if (error) throw error
    return Response.json({ ...client, appointments: data ?? [] })
  } catch (error) {
    return failed('fetch', error)
  }
}

// PATCH — accounts own their name and phone, so the shop can only edit its notes about them.
export async function PATCH(request: NextRequest, { params }: RouteProps) {
  try {
    const found = await load(params)
    if (found instanceof Response) return found
    const { context, ref } = found
    const input = readClientInput(await request.json())
    const updatedAt = new Date().toISOString()

    if (ref.kind === 'account') {
      const { error } = await supabaseAdmin
        .from('shop_clients')
        .upsert(
          { shop_id: context.shopId, user_id: ref.id, notes: input.notes || null, updated_at: updatedAt },
          { onConflict: 'shop_id,user_id' }
        )
      if (error) throw error
      return Response.json({ notes: input.notes })
    }

    const phone = cleanPhone(input.phone)
    if (!input.fullName) return Response.json({ error: 'fullName is required' }, { status: 400 })
    if (!phone) return Response.json({ error: 'phone is invalid' }, { status: 400 })
    const { error } = await supabaseAdmin
      .from('shop_clients')
      .update({ full_name: input.fullName, phone, notes: input.notes || null, updated_at: updatedAt })
      .eq('id', ref.id)
      .eq('shop_id', context.shopId)
    if (error) throw error
    return Response.json({ fullName: input.fullName, phone, notes: input.notes })
  } catch (error) {
    return failed('update', error)
  }
}

// DELETE — only records created by the shop. Past appointments stay, without personal data.
export async function DELETE(_request: NextRequest, { params }: RouteProps) {
  try {
    const found = await load(params)
    if (found instanceof Response) return found
    const { context, ref } = found
    if (ref.kind === 'account') {
      return Response.json({ error: 'Clients with an account cannot be deleted here' }, { status: 400 })
    }

    const { data: upcoming, error: upcomingError } = await supabaseAdmin
      .from('appointments')
      .select('id')
      .eq('shop_client_id', ref.id)
      .neq('status', 'cancelled')
      .gt('ends_at', new Date().toISOString())
      .limit(1)
    if (upcomingError) throw upcomingError
    if (upcoming && upcoming.length > 0) {
      return Response.json({ error: 'Client has upcoming appointments' }, { status: 409 })
    }

    const { error } = await supabaseAdmin.from('shop_clients').delete().eq('id', ref.id).eq('shop_id', context.shopId)
    if (error) throw error
    return new Response(null, { status: 204 })
  } catch (error) {
    return failed('delete', error)
  }
}
