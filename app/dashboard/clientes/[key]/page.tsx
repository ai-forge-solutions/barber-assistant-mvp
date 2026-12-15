'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import ClientForm from '@/components/dashboard/ClientForm'
import { bodyText, errorBox, field, ghostButton, labelText, mutedText, primaryButton, secondaryButton, sectionTitle } from '@/components/dashboard/styles'
import StatusBadge, { type AppointmentStatus } from '@/components/ui/StatusBadge'
import { formatPhone, phoneHref } from '@/lib/dashboard/client-display'
import { DEFAULT_TIMEZONE, dateTimeLabel } from '@/lib/utils/timezone'

type ClientAppointment = {
  id: string
  starts_at: string
  ends_at: string
  status: AppointmentStatus
  service: { name: string } | null
  barber: { display_name: string } | null
}

type ClientRecord = {
  key: string
  fullName: string
  phone: string
  email: string
  notes: string
  hasAccount: boolean
  appointments: ClientAppointment[]
}

export default function FichaClientePage() {
  const { key } = useParams<{ key: string }>()
  const router = useRouter()
  const [client, setClient] = useState<ClientRecord | null>(null)
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE)
  const [loadedAt, setLoadedAt] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [editing, setEditing] = useState(false)
  const [notes, setNotes] = useState('')
  const [notesState, setNotesState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [res, shopRes] = await Promise.all([
          fetch(`/api/dashboard/clients/${key}`),
          fetch('/api/dashboard/shop'),
        ])
        const shop = shopRes.ok ? await shopRes.json() : null
        if (cancelled) return
        if (res.status === 404) { setState('missing'); return }
        if (!res.ok) throw new Error()
        const data: ClientRecord = await res.json()
        if (cancelled) return
        if (shop?.timezone) setTimezone(shop.timezone)
        setClient(data)
        setNotes(data.notes)
        setLoadedAt(Date.now())
        setState('ready')
      } catch {
        if (!cancelled) setState('error')
      }
    }
    void load()
    return () => { cancelled = true }
  }, [key])

  async function saveNotes() {
    if (!client) return
    setNotesState('saving')
    setError('')
    try {
      const res = await fetch(`/api/dashboard/clients/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: client.fullName, phone: client.phone, notes }),
      })
      if (!res.ok) throw new Error()
      const saved = await res.json()
      setClient({ ...client, notes: saved.notes })
      setNotes(saved.notes)
      setNotesState('saved')
    } catch {
      setNotesState('idle')
      setError('No hemos podido guardar las notas. Inténtalo de nuevo.')
    }
  }

  async function remove() {
    setError('')
    const res = await fetch(`/api/dashboard/clients/${key}`, { method: 'DELETE' }).catch(() => null)
    if (res?.ok) { router.replace('/dashboard/clientes'); return }
    setConfirmDelete(false)
    setError(res?.status === 409
      ? 'Tiene citas pendientes. Cancélalas en la agenda antes de borrar la ficha.'
      : 'No hemos podido borrar la ficha. Inténtalo de nuevo.')
  }

  if (state === 'loading') {
    return <div className="flex-1 flex items-center justify-center"><span className={mutedText}>Cargando ficha…</span></div>
  }
  if (!client) {
    return (
      <div className="flex flex-col px-4 py-12 gap-4 text-center">
        <p className={sectionTitle}>{state === 'missing' ? 'No encontramos esta ficha' : 'No hemos podido cargar la ficha'}</p>
        <Link href="/dashboard/clientes" className={ghostButton}>Volver a clientes</Link>
      </div>
    )
  }

  const isUpcoming = (a: ClientAppointment) =>
    new Date(a.ends_at).getTime() > loadedAt && (a.status === 'confirmed' || a.status === 'pending')
  const upcoming = client.appointments.filter(isUpcoming).reverse()
  const history = client.appointments.filter((a) => !isUpcoming(a))

  return (
    <div className="flex flex-col px-4 py-5 gap-6">
      <Link href="/dashboard/clientes" className="font-['DM_Sans'] text-[14px] text-[#1A3A6B] underline min-h-[44px] flex items-center -my-3 self-start">Clientes</Link>

      {editing ? (
        <ClientForm
          initial={client}
          submitLabel="Guardar"
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            // Reload everything the form may have changed, notes included
            fetch(`/api/dashboard/clients/${key}`).then((res) => res.ok ? res.json() : null).then((data) => {
              if (data) { setClient(data); setNotes(data.notes) }
            })
          }}
        />
      ) : (
        <section className="border-2 border-[#111111] rounded-sm px-4 py-4 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-['Oswald'] font-bold text-[24px] leading-tight text-[#111111] uppercase break-words">{client.fullName}</h1>
              {client.phone
                ? <a href={phoneHref(client.phone, 'call')} className="font-['Oswald'] font-semibold text-[26px] text-[#1A3A6B] min-h-[44px] flex items-center">{formatPhone(client.phone)}</a>
                : <p className={bodyText}>Sin teléfono</p>}
              {client.email && <p className={`${mutedText} break-all`}>{client.email}</p>}
            </div>
            {!client.hasAccount && (
              <button onClick={() => setEditing(true)} className="font-['Oswald'] font-semibold text-[12px] tracking-[0.08em] uppercase text-[#1A3A6B] min-h-[44px] px-2 shrink-0">Editar</button>
            )}
          </div>
          <Link href={`/dashboard/agenda/nueva?cliente=${client.key}`} className={primaryButton}>Dar cita</Link>
          {client.phone && (
            <div className="grid grid-cols-2 gap-2">
              <a href={phoneHref(client.phone, 'call')} className={secondaryButton}>Llamar</a>
              <a href={phoneHref(client.phone, 'message')} className={secondaryButton}>Mensaje</a>
            </div>
          )}
          {client.hasAccount && <p className={mutedText}>Reserva con su cuenta. Su nombre y su teléfono los cambia el cliente.</p>}
        </section>
      )}

      {error && <p role="alert" className={errorBox}>{error}</p>}

      {!editing && (
        <section>
          <label htmlFor="notes" className={labelText}>Notas</label>
          <textarea id="notes" rows={3} maxLength={1000} value={notes} onChange={(e) => { setNotes(e.target.value); setNotesState('idle') }} placeholder="Solo las ves tú y tu equipo" className={field} />
          {(notes !== client.notes || notesState !== 'idle') && (
            <button onClick={saveNotes} disabled={notesState !== 'idle'} className={`${ghostButton} mt-2 w-full`}>
              {notesState === 'saving' ? 'Guardando…' : notesState === 'saved' ? 'Guardado' : 'Guardar notas'}
            </button>
          )}
        </section>
      )}

      <AppointmentList title="Próximas citas" empty="No tiene citas próximas." appointments={upcoming} timezone={timezone} />
      <AppointmentList title="Historial" empty="Todavía no ha venido." appointments={history} timezone={timezone} />

      {!client.hasAccount && !editing && (
        confirmDelete ? (
          <div className="border-2 border-[#C8102E] rounded-sm px-4 py-4 flex flex-col gap-3">
            <p className="font-['DM_Sans'] text-[14px] text-[#111111]">Se borran su nombre, teléfono y notas. No se puede deshacer.</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmDelete(false)} className={ghostButton}>No borrar</button>
              <button onClick={remove} className={primaryButton}>Borrar ficha</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="font-['DM_Sans'] text-[14px] text-[#C8102E] underline min-h-[44px] self-start">Borrar ficha</button>
        )
      )}
    </div>
  )
}

function AppointmentList({ title, empty, appointments, timezone }: {
  title: string
  empty: string
  appointments: ClientAppointment[]
  timezone: string
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className={sectionTitle}>{title}</h2>
      {appointments.length === 0 ? <p className={mutedText}>{empty}</p> : (
        <ul className="border-t border-[#E5E5E5]">
          {appointments.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 border-b border-[#E5E5E5] py-3">
              <div className="min-w-0">
                <p className="font-['Oswald'] font-semibold text-[16px] text-[#111111]">{dateTimeLabel(a.starts_at, timezone)}</p>
                <p className={`${mutedText} break-words`}>{a.service?.name ?? 'Servicio'} · {a.barber?.display_name ?? 'Barbero'}</p>
              </div>
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
