import { supabaseAdmin } from '@/lib/supabase/admin'
import type { BookingCheck } from '@/lib/booking/validate'

type Client = { client_id: string } | { shop_client_id: string }

/** Inserts a checked booking. Returns the appointment or the error response. */
export async function insertAppointment(
  check: Extract<BookingCheck, { ok: true }>,
  barberId: string,
  client: Client
) {
  const { data, error } = await supabaseAdmin
    .from('appointments')
    .insert({
      shop_id: check.shop.shopId,
      barber_id: barberId,
      service_id: check.service.id,
      ...client,
      starts_at: check.startsAt,
      ends_at: check.endsAt,
      status: 'confirmed',
      reminder_sent: false,
    })
    .select()
    .single()

  // appointments_barber_no_overlap: someone took the slot between the check and the insert
  if (error?.code === '23P01') {
    return Response.json({ error: 'This slot is no longer available' }, { status: 409 })
  }
  if (error || !data) return Response.json({ error: 'Failed to create appointment' }, { status: 500 })
  return data
}
