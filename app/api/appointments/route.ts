import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { signCancelToken } from '@/lib/utils/jwt'
import { Resend } from 'resend'
import { confirmationEmailHtml } from '@/lib/emails/confirmation'
import { newAppointmentEmailHtml } from '@/lib/emails/new-appointment'
import { getCustomer } from '@/lib/auth/customers'
import { getBarberShop } from '@/lib/booking/barber-shop'
import { validateBooking } from '@/lib/booking/validate'
import { DEFAULT_TIMEZONE, dayBounds } from '@/lib/utils/timezone'

const resend = new Resend(process.env.RESEND_API_KEY)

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

  // Insert appointment
  const { data: appointment, error: insertError } = await supabaseAdmin
    .from('appointments')
    .insert({
      barber_id: barberId,
      service_id: serviceId,
      client_id: user.id,
      starts_at: check.startsAt,
      ends_at: check.endsAt,
      status: 'confirmed',
      reminder_sent: false,
    })
    .select()
    .single()

  // appointments_barber_no_overlap: someone took the slot between the check and the insert
  if (insertError?.code === '23P01') {
    return Response.json({ error: 'This slot is no longer available' }, { status: 409 })
  }
  if (insertError || !appointment) {
    return Response.json({ error: 'Failed to create appointment' }, { status: 500 })
  }

  // Trigger emails (fire and forget — don't block response on email delivery)
  triggerEmails(appointment, check.service, check.shop.timezone).catch(console.error)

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

  return Response.json(data)
}

// ─── Email helper ─────────────────────────────────────────────────────────────
async function triggerEmails(
  appointment: { id: string; barber_id: string; service_id: string; client_id: string; starts_at: string },
  service: { name: string; price: number; shop_id: string },
  timezone: string
) {
  // Fetch all details needed for emails
  const [barberResult, shopResult, clientResult] = await Promise.all([
    supabaseAdmin
      .from('barbers')
      .select('user_id, display_name, notification_email')
      .eq('id', appointment.barber_id)
      .maybeSingle(),
    supabaseAdmin
      .from('shops')
      .select('name')
      .eq('id', service.shop_id)
      .maybeSingle(),
    supabaseAdmin.auth.admin.getUserById(appointment.client_id),
  ])

  const barber = barberResult.data
  const shop = shopResult.data
  const clientUser = clientResult.data?.user

  if (!barber || !shop || !clientUser) return

  // Fetch barber's user email
  const barberUserResult = await supabaseAdmin.auth.admin.getUserById(barber.user_id)
  const barberUser = barberUserResult.data?.user

  const clientEmail = clientUser.email
  const customer = await getCustomer(clientUser)
  const clientName = customer?.full_name || clientUser.user_metadata?.full_name || clientUser.email || 'Cliente'
  const clientPhone = customer?.phone || clientUser.user_metadata?.phone || ''
  const barberName = barber.display_name || barberUser?.user_metadata?.full_name || barberUser?.email || 'Barbero'

  const cancelToken = await signCancelToken(appointment.id)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const cancelUrl = `${appUrl}/api/cancel/${cancelToken}`

  const emailPromises: Promise<unknown>[] = []

  // Confirmation to client
  if (clientEmail) {
    emailPromises.push(
      resend.emails.send({
        from: `${shop.name} <noreply@${process.env.RESEND_DOMAIN ?? 'resend.dev'}>`,
        to: clientEmail,
        subject: `Cita confirmada — ${shop.name}`,
        html: confirmationEmailHtml({
          clientName,
          shopName: shop.name,
          barberName,
          serviceName: service.name,
          servicePrice: service.price,
          startsAt: appointment.starts_at,
          timezone,
          cancelUrl,
        }),
      })
    )
  }

  // Notification to the corresponding barber (if notifications enabled)
  const barberEmail = barber.notification_email ? barberUser?.email : null
  if (barberEmail) {
    emailPromises.push(
      resend.emails.send({
        from: `${shop.name} <noreply@${process.env.RESEND_DOMAIN ?? 'resend.dev'}>`,
        to: barberEmail,
        subject: `Nueva cita — ${clientName}`,
        html: newAppointmentEmailHtml({
          barberName,
          clientName,
          clientEmail: clientEmail ?? '',
          clientPhone,
          shopName: shop.name,
          serviceName: service.name,
          servicePrice: service.price,
          startsAt: appointment.starts_at,
          timezone,
        }),
      })
    )
  }

  await Promise.allSettled(emailPromises)
}
