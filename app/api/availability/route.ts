import type { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getBarberShop } from '@/lib/booking/barber-shop'
import { generateSlots } from '@/lib/utils/time'
import { dayBounds, toInstant } from '@/lib/utils/timezone'

// GET /api/availability?barberId=&serviceId=&date=YYYY-MM-DD
// Public — no auth required. Slots are HH:MM in the shop's timezone.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const barberId = searchParams.get('barberId')
  const serviceId = searchParams.get('serviceId')
  const date = searchParams.get('date')

  if (!barberId || !serviceId || !date) {
    return Response.json(
      { error: 'barberId, serviceId, and date are required' },
      { status: 400 }
    )
  }

  const shop = await getBarberShop(barberId)
  if (!shop) return Response.json({ error: 'Barber not found' }, { status: 404 })

  const bounds = dayBounds(date, shop.timezone)
  if (!bounds) {
    return Response.json({ error: 'Invalid date format. Use YYYY-MM-DD' }, { status: 400 })
  }

  // day_of_week: 0=Sun, 1=Mon, ..., 6=Sat
  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay()

  const { data: scheduleRows, error: scheduleError } = await supabaseAdmin
    .from('schedules')
    .select('start_time, end_time, break_start, break_end')
    .eq('barber_id', barberId)
    .eq('day_of_week', dayOfWeek)
    .limit(1)

  if (scheduleError) {
    return Response.json({ error: 'Failed to fetch schedule' }, { status: 500 })
  }

  const schedule = scheduleRows?.[0] ?? null
  if (!schedule) return Response.json({ date, barberId, slots: [] })

  const { data: service, error: serviceError } = await supabaseAdmin
    .from('services')
    .select('duration_min')
    .eq('id', serviceId)
    .maybeSingle()

  if (serviceError || !service) {
    return Response.json({ error: 'Service not found' }, { status: 404 })
  }

  const [appointments, blocks] = await Promise.all([
    supabaseAdmin
      .from('appointments')
      .select('starts_at, ends_at')
      .eq('barber_id', barberId)
      .not('status', 'in', '("cancelled")')
      .lt('starts_at', bounds.to)
      .gt('ends_at', bounds.from),
    supabaseAdmin
      .from('blocked_slots')
      .select('starts_at, ends_at')
      .eq('barber_id', barberId)
      .lt('starts_at', bounds.to)
      .gt('ends_at', bounds.from),
  ])

  if (appointments.error || blocks.error) {
    return Response.json({ error: 'Failed to fetch appointments' }, { status: 500 })
  }

  const occupied = [...(appointments.data ?? []), ...(blocks.data ?? [])].map((range) => ({
    start: new Date(range.starts_at).getTime(),
    end: new Date(range.ends_at).getTime(),
  }))
  const now = Date.now()

  const slots = generateSlots(
    schedule.start_time,
    schedule.end_time,
    service.duration_min,
    schedule.break_start ?? null,
    schedule.break_end ?? null,
    []
  ).filter((slot) => {
    const instant = toInstant(`${date}T${slot}:00`, shop.timezone)
    if (!instant) return false
    const start = new Date(instant).getTime()
    const end = start + service.duration_min * 60_000
    return start > now && !occupied.some((range) => start < range.end && end > range.start)
  })

  return Response.json({ date, barberId, slots })
}
