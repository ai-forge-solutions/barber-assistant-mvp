import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getDashboardAccess } from '@/lib/dashboard/access'

export type DashboardContext = {
  userId: string
  shopId: string
  /** Barbers whose agenda this person manages: the whole shop for the owner, only themselves otherwise. */
  barberIds: string[]
}

/** Signed-in member of a shop with an active subscription, or the error response to return. */
export async function getDashboardContext(): Promise<DashboardContext | Response> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const access = await getDashboardAccess(user.id)
  if (!access.shop || !access.hasActiveSubscription) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  if (access.barber) return { userId: user.id, shopId: access.shop.id, barberIds: [access.barber.id] }

  const { data, error } = await supabaseAdmin.from('barbers').select('id').eq('shop_id', access.shop.id)
  if (error) return Response.json({ error: 'Failed to fetch barbers' }, { status: 500 })
  return { userId: user.id, shopId: access.shop.id, barberIds: (data ?? []).map((barber) => barber.id) }
}
