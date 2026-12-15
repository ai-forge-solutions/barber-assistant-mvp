export function normalized(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** Matches by name, email or phone, ignoring accents and phone spacing. */
export function matchesClient(client: { fullName: string; email: string; phone: string }, query: string) {
  const term = normalized(query.trim())
  if (!term) return true
  if (normalized(`${client.fullName} ${client.email}`).includes(term)) return true
  const digits = term.replace(/[\s().+-]/g, '')
  return /^\d+$/.test(digits) && client.phone.replace(/\D/g, '').includes(digits)
}

/** +34600111222 → 600 111 222; other countries keep their prefix. */
export function formatPhone(phone: string) {
  const spanish = /^\+34(\d{3})(\d{3})(\d{3})$/.exec(phone.replace(/\s+/g, ''))
  return spanish ? spanish.slice(1).join(' ') : phone
}

export function phoneHref(phone: string, type: 'call' | 'message', text?: string) {
  const number = phone.replace(/[^\d+]/g, '')
  return type === 'call' ? `tel:${number}` : `sms:${number}${text ? `?&body=${encodeURIComponent(text)}` : ''}`
}
