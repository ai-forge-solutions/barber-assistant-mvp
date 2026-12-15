import { formatPhone, phoneHref } from '@/lib/dashboard/client-display'

/** Phone number that starts a call when tapped. */
export default function PhoneLink({ phone, name }: { phone: string; name: string }) {
  if (!phone) return <span className="font-['DM_Sans'] text-[14px] text-[#999999]">Sin teléfono</span>
  return (
    <a
      href={phoneHref(phone, 'call')}
      aria-label={`Llamar a ${name}, ${formatPhone(phone)}`}
      className="inline-flex items-center gap-2 min-h-[44px] font-['DM_Sans'] font-medium text-[16px] text-[#1A3A6B] underline underline-offset-4 hover:text-[#111111]"
    >
      <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.5a1 1 0 01-.5 1.21l-2.26 1.13a11 11 0 005.51 5.51l1.13-2.26a1 1 0 011.21-.5l4.5 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z" />
      </svg>
      {formatPhone(phone)}
    </a>
  )
}
