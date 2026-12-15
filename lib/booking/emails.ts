import { Resend } from 'resend'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { confirmationEmailHtml } from '@/lib/emails/confirmation'
import { newAppointmentEmailHtml } from '@/lib/emails/new-appointment'
import { signCancelToken } from '@/lib/utils/jwt'

const resend = new Resend(process.env.RESEND_API_KEY)

/** Confirms to the client (if they have an email) and notifies the barber, unless the barber made the booking. */
export async function sendBookingEmails({ appointment, service, shop, client, bookedByUserId }: {
  appointment: { id: string; barber_id: string; starts_at: string }
  service: { name: string; price: number }
  shop: { shopName: string; timezone: string }
  client: { name: string; email: string; phone: string }
  bookedByUserId?: string
}) {
  const { data: barber } = await supabaseAdmin
    .from('barbers')
    .select('user_id, display_name, notification_email')
    .eq('id', appointment.barber_id)
    .maybeSingle()
  if (!barber) return

  const { data: barberAuth } = barber.user_id
    ? await supabaseAdmin.auth.admin.getUserById(barber.user_id)
    : { data: null }
  const barberUser = barberAuth?.user
  const barberName = barber.display_name || barberUser?.user_metadata?.full_name || barberUser?.email || 'Barbero'
  const from = `${shop.shopName} <noreply@${process.env.RESEND_DOMAIN ?? 'resend.dev'}>`
  const details = {
    clientName: client.name,
    shopName: shop.shopName,
    barberName,
    serviceName: service.name,
    servicePrice: service.price,
    startsAt: appointment.starts_at,
    timezone: shop.timezone,
  }

  const emails: Promise<unknown>[] = []

  if (client.email) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    const cancelUrl = `${appUrl}/api/cancel/${await signCancelToken(appointment.id)}`
    emails.push(resend.emails.send({
      from,
      to: client.email,
      subject: `Cita confirmada — ${shop.shopName}`,
      html: confirmationEmailHtml({ ...details, cancelUrl }),
    }))
  }

  if (barber.notification_email && barberUser?.email && barber.user_id !== bookedByUserId) {
    emails.push(resend.emails.send({
      from,
      to: barberUser.email,
      subject: `Nueva cita — ${client.name}`,
      html: newAppointmentEmailHtml({ ...details, clientEmail: client.email, clientPhone: client.phone }),
    }))
  }

  await Promise.allSettled(emails)
}
