'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import ClientForm, { type SavedClient } from '@/components/dashboard/ClientForm'
import PhoneLink from '@/components/dashboard/PhoneLink'
import { bodyText, choice, errorBox, field, ghostButton, labelText, mutedText, pageTitle, primaryButton, secondaryButton, sectionTitle } from '@/components/dashboard/styles'
import { formatPhone, matchesClient, phoneHref } from '@/lib/dashboard/client-display'
import { DEFAULT_TIMEZONE, addDaysKey, dateKeyIn, dateTimeLabel, timeIn } from '@/lib/utils/timezone'

type Barber = { id: string; display_name: string; is_active: boolean }
type Service = { id: string; name: string; duration_min: number; price: number }
type Shop = { name: string; timezone?: string; owner_id?: string }

type Props = { barberIds: string[]; initialClientKey: string; initialBarberId: string; initialDate: string }

const dayLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`))

export default function NewAppointment({ barberIds, initialClientKey, initialBarberId, initialDate }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [shop, setShop] = useState<Shop | null>(null)
  const [clients, setClients] = useState<SavedClient[]>([])
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [services, setServices] = useState<Service[]>([])

  const [client, setClient] = useState<SavedClient | null>(null)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [barberId, setBarberId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(initialDate)
  const [slot, setSlot] = useState('')
  const [availability, setAvailability] = useState<{ request: string; slots: string[] | null }>({ request: '', slots: [] })
  const [reload, setReload] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [bookedAt, setBookedAt] = useState('')

  const timezone = shop?.timezone ?? DEFAULT_TIMEZONE
  const today = dateKeyIn(new Date(), timezone)
  const request = barberId && serviceId && date
    ? `barberId=${barberId}&serviceId=${serviceId}&date=${date}&v=${reload}` : ''
  const loadingSlots = Boolean(request) && availability.request !== request
  const slots = availability.slots

  useEffect(() => {
    async function load() {
      try {
        const responses = await Promise.all(
          ['shop', 'clients', 'barbers', 'services'].map((name) => fetch(`/api/dashboard/${name}`))
        )
        if (responses.some((res) => !res.ok)) throw new Error()
        const [shopData, clientData, barberData, serviceData] = await Promise.all(responses.map((res) => res.json()))
        const own = (barberData as Barber[]).filter((b) => b.is_active && barberIds.includes(b.id))
        setShop(shopData)
        setClients(clientData)
        setBarbers(own)
        setServices(serviceData)
        setClient((clientData as SavedClient[]).find((c) => c.key === initialClientKey) ?? null)
        setBarberId(own.find((b) => b.id === initialBarberId)?.id ?? (own.length === 1 ? own[0].id : ''))
        if (serviceData.length === 1) setServiceId(serviceData[0].id)
        const todayKey = dateKeyIn(new Date(), shopData?.timezone ?? DEFAULT_TIMEZONE)
        setDate((current) => current >= todayKey ? current : todayKey)
      } catch {
        setLoadError(true)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!request) return
    let cancelled = false
    fetch(`/api/availability?${request}`)
      .then((res) => res.ok ? res.json() : Promise.reject(new Error()))
      .then((data) => { if (!cancelled) setAvailability({ request, slots: data.slots ?? [] }) })
      .catch(() => { if (!cancelled) setAvailability({ request, slots: null }) })
    return () => { cancelled = true }
  }, [request])

  async function book() {
    if (!client || !slot) return
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/dashboard/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientKey: client.key, barberId, serviceId, startsAt: `${date}T${slot}:00` }),
      })
      if (res.status === 409) {
        setSlot('')
        setReload((value) => value + 1)
        setError('Ese hueco se acaba de ocupar. Elige otro.')
        return
      }
      if (!res.ok) throw new Error()
      setBookedAt((await res.json()).starts_at)
    } catch {
      setError('No hemos podido guardar la cita. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex-1 flex items-center justify-center"><span className={mutedText}>Cargando…</span></div>
  }
  if (loadError) {
    return (
      <div className="flex flex-col px-4 py-12 gap-4">
        <p role="alert" className={errorBox}>No hemos podido cargar tus datos. Inténtalo de nuevo.</p>
        <button onClick={() => window.location.reload()} className={ghostButton}>Reintentar</button>
      </div>
    )
  }

  const service = services.find((s) => s.id === serviceId)
  const barber = barbers.find((b) => b.id === barberId)

  if (bookedAt && client) {
    const when = dateTimeLabel(bookedAt, timezone)
    return (
      <div className="flex flex-col px-4 py-8 gap-5">
        <div className="border-2 border-[#111111] border-l-4 border-l-[#1A3A6B] rounded-sm px-4 py-5 flex flex-col gap-1">
          <h1 className={pageTitle}>Cita confirmada</h1>
          <p className="font-['Oswald'] font-semibold text-[20px] text-[#1A3A6B]">{when}</p>
          <p className={bodyText}>{client.fullName} · {service?.name} con {barber?.display_name}</p>
        </div>
        <p className={bodyText}>
          {client.email
            ? 'Le enviamos la confirmación por correo.'
            : 'No tiene correo, así que no recibirá confirmación ni recordatorio. Avísale tú.'}
        </p>
        {client.phone && (
          <a href={phoneHref(client.phone, 'message', `Hola, ${client.fullName}. Tu cita en ${shop?.name} es el ${dayLabel(dateKeyIn(bookedAt, timezone), { weekday: 'long', day: 'numeric', month: 'long' })} a las ${timeIn(bookedAt, timezone)}.`)} className={secondaryButton}>
            Enviar mensaje con la cita
          </a>
        )}
        <Link href={`/dashboard/agenda?dia=${dateKeyIn(bookedAt, timezone)}&barbero=${barberId}`} className={primaryButton}>Ver en la agenda</Link>
      </div>
    )
  }

  const results = clients.filter((c) => matchesClient(c, query))
  const days = Array.from({ length: 14 }, (_, index) => addDaysKey(today, index))

  return (
    <div className="flex flex-col px-4 py-5 gap-7">
      <h1 className={pageTitle}>Dar cita</h1>

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Cliente</h2>
        {client ? (
          <div className="flex items-center justify-between gap-3 border-2 border-[#111111] rounded-sm px-4 py-3">
            <div className="min-w-0">
              <p className="font-['Oswald'] font-semibold text-[18px] text-[#111111] break-words">{client.fullName}</p>
              <PhoneLink phone={client.phone} name={client.fullName} />
            </div>
            <button onClick={() => setClient(null)} className="font-['Oswald'] font-semibold text-[12px] tracking-[0.08em] uppercase text-[#1A3A6B] min-h-[44px] px-2">Cambiar</button>
          </div>
        ) : creating ? (
          <ClientForm
            initialName={/\d/.test(query) ? '' : query}
            submitLabel="Guardar"
            existingLabel="Usar esta ficha"
            onCancel={() => setCreating(false)}
            onSaved={(saved) => { setClients((all) => [...all, saved]); setClient(saved); setCreating(false) }}
            onUseExisting={(existing) => {
              setClient(clients.find((c) => c.key === existing.key) ?? { ...existing, phone: '', email: '' })
              setCreating(false)
            }}
          />
        ) : (
          <>
            <div>
              <label htmlFor="client-search" className={labelText}>Buscar por nombre o teléfono</label>
              <input id="client-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" placeholder="Manuel, 600 111…" className={field} />
            </div>
            {results.length > 0 ? (
              <ul className="border-t border-[#E5E5E5]">
                {results.slice(0, 6).map((c) => (
                  <li key={c.key} className="border-b border-[#E5E5E5]">
                    <button onClick={() => setClient(c)} className="w-full min-h-[52px] py-2 flex items-center justify-between gap-3 text-left hover:text-[#1A3A6B] text-[#111111]">
                      <span className="font-['DM_Sans'] font-medium text-[15px] break-words min-w-0">{c.fullName}</span>
                      <span className={`${bodyText} shrink-0`}>{formatPhone(c.phone)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={mutedText}>{query ? 'Nadie con ese nombre o teléfono.' : 'Todavía no tienes clientes.'}</p>
            )}
            {results.length > 6 && <p className={mutedText}>Hay {results.length - 6} más. Escribe para encontrarlo.</p>}
            <button onClick={() => setCreating(true)} className={secondaryButton}>Nuevo cliente</button>
          </>
        )}
      </section>

      {barbers.length > 1 && (
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitle}>Barbero</h2>
          <div className="flex flex-wrap gap-2">
            {barbers.map((b) => (
              <button key={b.id} aria-pressed={b.id === barberId} onClick={() => { setBarberId(b.id); setSlot('') }} className={choice(b.id === barberId)}>{b.display_name}</button>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Servicio</h2>
        {services.length === 0 && (
          <p className={bodyText}>Antes necesitas <Link href="/dashboard/servicios" className="text-[#1A3A6B] underline">crear un servicio</Link>.</p>
        )}
        <div className="grid gap-2">
          {services.map((s) => (
            <button key={s.id} aria-pressed={s.id === serviceId} onClick={() => { setServiceId(s.id); setSlot('') }} className={`${choice(s.id === serviceId)} flex items-center justify-between gap-3`}>
              <span className="break-words min-w-0">{s.name}</span>
              <span className="shrink-0">{s.duration_min} min · {s.price}€</span>
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Día</h2>
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
          {days.map((day, index) => (
            <button key={day} aria-pressed={day === date} onClick={() => { setDate(day); setSlot('') }} className={`${choice(day === date)} shrink-0 min-w-[68px] text-center`}>
              <span className="block text-[12px]">{index === 0 ? 'Hoy' : dayLabel(day, { weekday: 'short' })}</span>
              <span className="block font-['Oswald'] font-semibold text-[18px] leading-tight">{dayLabel(day, { day: 'numeric' })}</span>
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="other-date" className={labelText}>Otra fecha</label>
          <input id="other-date" type="date" min={today} value={date} onChange={(e) => { setDate(e.target.value); setSlot('') }} className={field} />
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-live="polite">
        <h2 className={sectionTitle}>Hora</h2>
        {!request ? <p className={mutedText}>{barbers.length > 1 && !barberId ? 'Elige barbero y servicio para ver los huecos.' : 'Elige servicio y día para ver los huecos.'}</p>
          : loadingSlots ? <p className={mutedText}>Buscando huecos…</p>
          : slots === null ? <button onClick={() => setReload((value) => value + 1)} className={ghostButton}>No se han cargado los huecos. Reintentar</button>
          : slots.length === 0 ? <p className={bodyText}>No quedan huecos este día. Prueba con otro.</p>
          : (
            <div className="grid grid-cols-4 gap-2">
              {slots.map((time) => (
                <button key={time} aria-pressed={time === slot} onClick={() => { setSlot(time); setError('') }} className={`${choice(time === slot)} text-center px-1`}>{time}</button>
              ))}
            </div>
          )}
      </section>

      {error && <p role="alert" className={errorBox}>{error}</p>}

      <div className="flex flex-col gap-2">
        {client && service && slot && (
          <p className="font-['DM_Sans'] text-[14px] text-[#111111]">
            {client.fullName}, {dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long' })} a las {slot}. {service.name}.
          </p>
        )}
        <button onClick={book} disabled={!client || !barberId || !serviceId || !slot || loadingSlots || saving} className={primaryButton}>
          {saving ? 'Guardando…' : 'Confirmar cita'}
        </button>
        <button onClick={() => router.back()} className={ghostButton}>Cancelar</button>
      </div>
    </div>
  )
}
