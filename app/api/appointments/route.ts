import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getCustomer } from '@/lib/auth/customers'
import { getBarberShop } from '@/lib/booking/barber-shop'
import { insertAppointment } from '@/lib/booking/create'
import { sendBookingEmails } from '@/lib/booking/emails'
import { validateBooking } from '@/lib/booking/validate'
import { withClientContacts } from '@/lib/dashboard/clients'
import { DEFAULT_TIMEZONE, dayBounds } from '@/lib/utils/timezone'

// ─── POST /api/appointments ───────────────────────────────────────────────────
// Body: { barberId, serviceId, clientId, startsAt }
// startsAt is the shop's wall clock (YYYY-MM-DDTHH:mm:ss) or an instant with explicit offset.
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { barberId, serviceId, clientId, startsAt } = body

  if (!barberId || !serviceId || !clientId || !startsAt) {
    return Response.json(
      { error: 'barberId, serviceId, clientId, and startsAt are required' },
      { status: 400 }
    )
  }

  // Clients book for themselves only; the dashboard has its own endpoints.
  if (clientId !== user.id) return Response.json({ error: 'Forbidden' }, { status: 403 })

  const check = await validateBooking({ barberId, serviceId, startsAt })
  if (!check.ok) return Response.json({ error: check.error }, { status: check.status })

  const appointment = await insertAppointment(check, barberId, { client_id: user.id })
  if (appointment instanceof Response) return appointment

  // Fire and forget — don't block the response on email delivery
  getCustomer(user)
    .then((customer) => sendBookingEmails({
      appointment, service: check.service, shop: check.shop,
      client: {
        name: customer?.full_name || user.email || 'Cliente',
        email: user.email ?? '',
        phone: customer?.phone ?? '',
      },
    }))
    .catch(console.error)

  return Response.json(appointment, { status: 201 })
}

// ─── GET /api/appointments ────────────────────────────────────────────────────
// Query: barberId?, shopId?, clientId?, date?
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = request.nextUrl
  const barberId = searchParams.get('barberId')
  const shopId = searchParams.get('shopId')
  const clientId = searchParams.get('clientId')
  const date = searchParams.get('date')

  let effectiveClientId = clientId
  if (!barberId && !shopId && !effectiveClientId) {
    effectiveClientId = user.id
  }

  // Verify the requester is authorized for the requested scope
  if (effectiveClientId && effectiveClientId !== user.id) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  if (barberId) {
    const { data: barberRow } = await supabaseAdmin
      .from('barbers')
      .select('id, user_id, shop_id')
      .eq('id', barberId)
      .maybeSingle()

    if (!barberRow) return Response.json({ error: 'Forbidden' }, { status: 403 })

    const isBarber = barberRow.user_id === user.id
    let isOwner = false

    if (!isBarber && barberRow.shop_id) {
      const { data: shopRow } = await supabaseAdmin
        .from('shops')
        .select('id')
        .eq('id', barberRow.shop_id)
        .eq('owner_id', user.id)
        .maybeSingle()

      isOwner = !!shopRow
    }

    if (!isBarber && !isOwner) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  let timezone = DEFAULT_TIMEZONE
  if (barberId) timezone = (await getBarberShop(barberId))?.timezone ?? DEFAULT_TIMEZONE

  if (shopId) {
    const { data: shopRow } = await supabaseAdmin
      .from('shops')
      .select('id, timezone')
      .eq('id', shopId)
      .eq('owner_id', user.id)
      .maybeSingle()
    if (!shopRow) return Response.json({ error: 'Forbidden' }, { status: 403 })
    timezone = shopRow.timezone || timezone
  }

  let query = supabaseAdmin
    .from('appointments')
    .select(`
      *,
      service:service_id ( id, name, duration_min, price, shop_id ),
      barber:barber_id ( id, display_name, user_id, shop:shop_id ( name, slug, timezone ) )
    `)

  if (barberId) query = query.eq('barber_id', barberId)
  if (effectiveClientId) query = query.eq('client_id', effectiveClientId)
  if (date) {
    const bounds = dayBounds(date, timezone)
    if (!bounds) return Response.json({ error: 'Invalid date format. Use YYYY-MM-DD' }, { status: 400 })
    query = query.gte('starts_at', bounds.from).lt('starts_at', bounds.to)
  }

  if (shopId) {
    // Filter by shop via service
    const { data: serviceIds } = await supabaseAdmin
      .from('services')
      .select('id')
      .eq('shop_id', shopId)
    const ids = (serviceIds ?? []).map((s: { id: string }) => s.id)
    if (ids.length === 0) return Response.json([])
    query = query.in('service_id', ids)
  }

  const { data, error } = await query.order('starts_at', { ascending: true })

  if (error) {
    return Response.json({ error: 'Failed to fetch appointments' }, { status: 500 })
  }

  // Contact details only for an agenda whose access was verified above
  if (!barberId && !shopId) return Response.json(data)
  try {
    return Response.json(await withClientContacts(data ?? []))
  } catch (contactError) {
    console.error('[appointments] client contacts failed:', contactError)
    return Response.json({ error: 'Failed to fetch appointments' }, { status: 500 })
  }
}
