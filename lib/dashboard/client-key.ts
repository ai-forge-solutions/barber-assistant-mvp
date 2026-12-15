/** Dashboard id of a client: "u_<uuid>" books with an account, "m_<uuid>" is a record created by the shop. */
export type ClientRef = { kind: 'account' | 'manual'; id: string }

export const clientKey = (kind: ClientRef['kind'], id: string) => `${kind === 'account' ? 'u' : 'm'}_${id}`

export function parseClientKey(key: unknown): ClientRef | null {
  const match = typeof key === 'string'
    && /^([um])_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(key)
  return match ? { kind: match[1] === 'u' ? 'account' : 'manual', id: match[2] } : null
}

/** E.164-like phone, Spanish by default. Null when it cannot be dialled. */
export function cleanPhone(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const digits = value.replace(/[\s().-]/g, '').replace(/^00/, '+')
  const phone = digits.startsWith('+') ? digits : `+34${digits}`
  return /^\+\d{9,15}$/.test(phone) ? phone : null
}
