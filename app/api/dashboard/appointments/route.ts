import type { NextRequest } from 'next/server'
import { insertAppointment } from '@/lib/booking/create'
import { sendBookingEmails } from '@/lib/booking/emails'
import { validateBooking } from '@/lib/booking/validate'
import { parseClientKey } from '@/lib/dashboard/client-key'
import { findShopClient } from '@/lib/dashboard/clients'
import { getDashboardContext } from '@/lib/dashboard/context'

// POST /api/dashboard/appointments
// Body: { clientKey, barberId, serviceId, startsAt } — the barber books for one of the shop's clients
export async function POST(request: NextRequest) {
  const context = await getDashboardContext()
  if (context instanceof Response) return context

  const { clientKey, barberId, serviceId, startsAt } = await request.json()
  const ref = parseClientKey(clientKey)
  if (!ref || !barberId || !serviceId || !startsAt) {
    return Response.json({ error: 'clientKey, barberId, serviceId, and startsAt are required' }, { status: 400 })
  }
  if (!context.barberIds.includes(barberId)) return Response.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const client = await findShopClient(context, ref)
    if (!client) return Response.json({ error: 'Client not found' }, { status: 404 })

    const check = await validateBooking({ barberId, serviceId, startsAt })
    if (!check.ok) return Response.json({ error: check.error }, { status: check.status })

    const appointment = await insertAppointment(
      check, barberId, ref.kind === 'account' ? { client_id: ref.id } : { shop_client_id: ref.id }
    )
    if (appointment instanceof Response) return appointment

    sendBookingEmails({
      appointment, service: check.service, shop: check.shop,
      client: { name: client.fullName, email: client.email, phone: client.phone },
      bookedByUserId: context.userId,
    }).catch(console.error)

    return Response.json(appointment, { status: 201 })
  } catch (error) {
    console.error('[dashboard appointments] create failed:', error)
    return Response.json({ error: 'Failed to create appointment' }, { status: 500 })
  }
}
