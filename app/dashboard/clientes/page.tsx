'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import PhoneLink from '@/components/dashboard/PhoneLink'
import { primaryButton, secondaryButton } from '@/components/dashboard/styles'
import { matchesClient, phoneHref } from '@/lib/dashboard/client-display'

type ClientSummary = {
  key: string
  fullName: string
  email: string
  phone: string
  appointmentCount: number
  lastAppointmentAt: string | null
  nextAppointmentAt: string | null
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'CL'
}

function appointmentLabel(value: string | null) {
  if (!value) return 'Ninguna'
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

export default function ClientesPage() {
  const [clients, setClients] = useState<ClientSummary[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadClients() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch('/api/dashboard/clients')
        if (!res.ok) throw new Error()
        const data: ClientSummary[] = await res.json()
        setClients(data)
      } catch {
        setError('No hemos podido cargar tus clientes. Inténtalo de nuevo.')
      } finally {
        setLoading(false)
      }
    }

    loadClients()
  }, [])

  const filteredClients = useMemo(() => clients.filter((client) => matchesClient(client, query)), [clients, query])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <span className="font-['DM_Sans'] text-[14px] text-[#999999]">Cargando clientes…</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col px-4 py-5 gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-['Oswald'] font-bold text-[22px] text-[#111111] uppercase">
          Fichas de cliente
        </h1>
        <p className="font-['DM_Sans'] text-[14px] text-[#555555]">
          Teléfonos, notas y citas de tus clientes.
        </p>
      </div>

      <Link href="/dashboard/clientes/nuevo" className={primaryButton}>Nuevo cliente</Link>

      <div>
        <label htmlFor="client-search" className="block font-['Oswald'] font-semibold text-[11px] tracking-[0.08em] uppercase text-[#111111] mb-1.5">
          Buscar cliente
        </label>
        <input
          id="client-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nombre, email, teléfono…"
          className="w-full border border-[#E5E5E5] focus:border-[#111111] rounded-sm px-4 py-3 font-['DM_Sans'] text-[14px] text-[#111111] placeholder:text-[#999999] outline-none min-h-[44px] bg-white"
        />
      </div>

      {error && (
        <p className="font-['DM_Sans'] text-[13px] text-[#C8102E] border border-[#C8102E] rounded-sm px-4 py-3">
          {error}
        </p>
      )}

      {!error && clients.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 gap-3 border border-[#E5E5E5] rounded-sm bg-white px-5 text-center">
          <p className="font-['Oswald'] font-semibold text-[18px] text-[#111111] uppercase">
            Aún no hay clientes
          </p>
          <p className="font-['DM_Sans'] text-[14px] text-[#555555]">
            Crea la ficha de quien te llama. Quien reserve por la web aparecerá aquí solo.
          </p>
        </div>
      )}

      {!error && clients.length > 0 && filteredClients.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 gap-3 border border-[#E5E5E5] rounded-sm bg-white px-5 text-center">
          <p className="font-['Oswald'] font-semibold text-[16px] text-[#111111] uppercase">
            Sin resultados
          </p>
          <p className="font-['DM_Sans'] text-[14px] text-[#555555]">
            Prueba con otro nombre, correo o teléfono.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {filteredClients.map((client) => {
          return (
            <article key={client.key} className="border-2 border-[#111111] border-l-4 border-l-[#1A3A6B] rounded-sm bg-white px-4 py-4 flex flex-col gap-4">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-[#E5E5E5] rounded-sm flex items-center justify-center shrink-0">
                  <span className="font-['Oswald'] font-bold text-[14px] text-[#555555]">
                    {initials(client.fullName)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <Link href={`/dashboard/clientes/${client.key}`} className="flex items-center justify-between gap-3 min-h-[44px]">
                    <h2 className="font-['Oswald'] font-semibold text-[18px] text-[#111111] uppercase break-words min-w-0">
                      {client.fullName}
                    </h2>
                    <span className="font-['DM_Sans'] text-[13px] text-[#1A3A6B] underline shrink-0">Ver ficha</span>
                  </Link>
                  <PhoneLink phone={client.phone} name={client.fullName} />
                  {client.email && <p className="font-['DM_Sans'] text-[12px] text-[#999999] truncate">{client.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="border border-[#E5E5E5] rounded-sm px-3 py-2">
                  <p className="font-['Oswald'] font-semibold text-[10px] tracking-[0.1em] uppercase text-[#999999]">
                    Próxima
                  </p>
                  <p className="font-['DM_Sans'] text-[12px] text-[#555555] mt-1 truncate">
                    {appointmentLabel(client.nextAppointmentAt)}
                  </p>
                </div>
                <div className="border border-[#E5E5E5] rounded-sm px-3 py-2">
                  <p className="font-['Oswald'] font-semibold text-[10px] tracking-[0.1em] uppercase text-[#999999]">
                    Última
                  </p>
                  <p className="font-['DM_Sans'] text-[12px] text-[#555555] mt-1 truncate">
                    {appointmentLabel(client.lastAppointmentAt)}
                  </p>
                </div>
              </div>

              <div className="grid grid-flow-col auto-cols-fr gap-2">
                <Link href={`/dashboard/agenda/nueva?cliente=${client.key}`} className={primaryButton}>Dar cita</Link>
                {client.phone && <a href={phoneHref(client.phone, 'call')} className={secondaryButton}>Llamar</a>}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
