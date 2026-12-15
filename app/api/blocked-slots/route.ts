import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getBarberShop } from '@/lib/booking/barber-shop'
import { DEFAULT_TIMEZONE, dayBounds, toInstant } from '@/lib/utils/timezone'

interface BarberRow {
  id: string
  user_id: string
  shop_id: string
}

async function canManageBarber(barberId: string, userId: string) {
  const { data: barber } = await supabaseAdmin
    .from('barbers')
    .select('id, user_id, shop_id')
    .eq('id', barberId)
    .maybeSingle<BarberRow>()

  if (!barber) return { allowed: false, status: 404, error: 'Barber not found' }

  const isSelf = barber.user_id === userId

  const { data: shopRow } = await supabaseAdmin
    .from('shops')
    .select('id')
    .eq('id', barber.shop_id)
    .eq('owner_id', userId)
    .maybeSingle()

  if (!isSelf && !shopRow) return { allowed: false, status: 403, error: 'Forbidden' }

  return { allowed: true, status: 200, error: null }
}

// GET /api/blocked-slots?barberId=&from=YYYY-MM-DD&to=YYYY-MM-DD
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = request.nextUrl
  const barberId = searchParams.get('barberId')
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  if (!barberId) {
    return Response.json({ error: 'barberId is required' }, { status: 400 })
  }

  const auth = await canManageBarber(barberId, user.id)
  if (!auth.allowed) return Response.json({ error: auth.error }, { status: auth.status })

  const timezone = (await getBarberShop(barberId))?.timezone ?? DEFAULT_TIMEZONE
  const fromBounds = from ? dayBounds(from, timezone) : null
  const toBounds = to ? dayBounds(to, timezone) : null
  if ((from && !fromBounds) || (to && !toBounds)) {
    return Response.json({ error: 'Invalid date format. Use YYYY-MM-DD' }, { status: 400 })
  }

  let query = supabaseAdmin
    .from('blocked_slots')
    .select('id, barber_id, starts_at, ends_at, reason')
    .eq('barber_id', barberId)

  if (fromBounds) query = query.gt('ends_at', fromBounds.from)
  if (toBounds) query = query.lt('starts_at', toBounds.to)

  const { data, error } = await query.order('starts_at', { ascending: true })

  if (error) return Response.json({ error: 'Failed to fetch blocked slots' }, { status: 500 })

  return Response.json(data ?? [])
}

// POST /api/blocked-slots
// Body: { barberId, startsAt, endsAt, reason? }
// Legacy body also accepted: { barberId, date, startTime, endTime, reason? }
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { barberId, reason } = body

  if (!barberId) return Response.json({ error: 'barberId is required' }, { status: 400 })

  const auth = await canManageBarber(barberId, user.id)
  if (!auth.allowed) return Response.json({ error: auth.error }, { status: auth.status })

  const legacy = !body.startsAt && !body.endsAt && body.date && body.startTime && body.endTime
  const timezone = (await getBarberShop(barberId))?.timezone ?? DEFAULT_TIMEZONE
  const startsAt = toInstant(legacy ? `${body.date}T${body.startTime}` : body.startsAt, timezone)
  const endsAt = toInstant(legacy ? `${body.date}T${body.endTime}` : body.endsAt, timezone)

  if (!startsAt || !endsAt) {
    return Response.json({ error: 'startsAt and endsAt must be valid dates' }, { status: 400 })
  }

  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return Response.json({ error: 'endsAt must be after startsAt' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('blocked_slots')
    .insert({
      barber_id: barberId,
      starts_at: startsAt,
      ends_at: endsAt,
      reason: typeof reason === 'string' && reason.trim() ? reason.trim() : null,
    })
    .select('id, barber_id, starts_at, ends_at, reason')
    .single()

  if (error) {
    return Response.json({ error: 'Failed to create blocked slot' }, { status: 500 })
  }

  return Response.json(data, { status: 201 })
}
