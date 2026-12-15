import { supabaseAdmin } from '@/lib/supabase/admin'
import { DEFAULT_TIMEZONE } from '@/lib/utils/timezone'

export type BarberShop = { shopId: string; shopName: string; timezone: string; isActive: boolean }

/** Shop and timezone a barber works in. Every booking time is read in this timezone. */
export async function getBarberShop(barberId: string): Promise<BarberShop | null> {
  const { data: barber } = await supabaseAdmin
    .from('barbers')
    .select('shop_id, is_active')
    .eq('id', barberId)
    .maybeSingle()
  if (!barber?.shop_id) return null

  const { data: shop } = await supabaseAdmin
    .from('shops')
    .select('name, timezone')
    .eq('id', barber.shop_id)
    .maybeSingle()
  if (!shop) return null

  return {
    shopId: barber.shop_id,
    shopName: shop.name,
    timezone: shop.timezone || DEFAULT_TIMEZONE,
    isActive: barber.is_active !== false,
  }
}
