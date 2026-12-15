import { supabaseAdmin } from '@/lib/supabase/admin'
import { getBarberShop, type BarberShop } from '@/lib/booking/barber-shop'
import { toInstant } from '@/lib/utils/timezone'

type BookableService = { id: string; name: string; duration_min: number; price: number; shop_id: string }

export type BookingCheck =
  | { ok: true; service: BookableService; shop: BarberShop; startsAt: string; endsAt: string }
  | { ok: false; status: number; error: string }

const reject = (status: number, error: string): BookingCheck => ({ ok: false, status, error })

/** Rules shared by every way of creating an appointment. Overlaps are also enforced by the database. */
export async function validateBooking(input: {
  barberId: string
  serviceId: string
  startsAt: string
}): Promise<BookingCheck> {
  const { data: service, error: serviceError } = await supabaseAdmin
    .from('services')
    .select('id, name, duration_min, price, shop_id')
    .eq('id', input.serviceId)
    .maybeSingle()
  if (serviceError || !service) return reject(404, 'Service not found')

  const shop = await getBarberShop(input.barberId)
  if (!shop || !shop.isActive) return reject(404, 'Barber not found')
  if (service.shop_id !== shop.shopId) return reject(400, 'Service and barber belong to different shops')

  const startsAt = toInstant(input.startsAt, shop.timezone)
  if (!startsAt) return reject(400, 'Invalid startsAt')
  if (new Date(startsAt).getTime() <= Date.now()) return reject(400, 'startsAt must be in the future')
  const endsAt = new Date(new Date(startsAt).getTime() + service.duration_min * 60_000).toISOString()

  const { data: conflicts, error: conflictError } = await supabaseAdmin
    .from('appointments')
    .select('id')
    .eq('barber_id', input.barberId)
    .not('status', 'in', '("cancelled")')
    .lt('starts_at', endsAt)
    .gt('ends_at', startsAt)
  if (conflictError) return reject(500, 'Failed to verify appointments')
  if (conflicts && conflicts.length > 0) return reject(409, 'This slot is no longer available')

  const { data: blocked, error: blockedError } = await supabaseAdmin
    .from('blocked_slots')
    .select('id')
    .eq('barber_id', input.barberId)
    .lt('starts_at', endsAt)
    .gt('ends_at', startsAt)
  if (blockedError) return reject(500, 'Failed to verify blocked slots')
  if (blocked && blocked.length > 0) return reject(409, 'This day is blocked by the barber')

  return { ok: true, service, shop, startsAt, endsAt }
}
