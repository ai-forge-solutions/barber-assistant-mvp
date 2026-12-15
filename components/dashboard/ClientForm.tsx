'use client'

import { useState, type FormEvent } from 'react'
import { errorBox, field, ghostButton, labelText, primaryButton } from './styles'

export type SavedClient = { key: string; fullName: string; phone: string; email: string }

type Props = {
  initial?: { key: string; fullName: string; phone: string; notes: string }
  initialName?: string
  submitLabel: string
  onSaved: (client: SavedClient) => void
  onCancel: () => void
  /** What to do with a client that already has this phone. */
  onUseExisting?: (client: { key: string; fullName: string }) => void
  existingLabel?: string
}

export default function ClientForm({ initial, initialName = '', submitLabel, onSaved, onCancel, onUseExisting, existingLabel }: Props) {
  const [fullName, setFullName] = useState(initial?.fullName ?? initialName)
  const [phone, setPhone] = useState(initial?.phone ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [existing, setExisting] = useState<{ key: string; fullName: string } | null>(null)

  async function save(allowDuplicate = false) {
    if (!fullName.trim() || !phone.trim()) { setError('Pon el nombre y el teléfono.'); return }
    setSaving(true)
    setError('')
    try {
      const res = await fetch(initial ? `/api/dashboard/clients/${initial.key}` : '/api/dashboard/clients', {
        method: initial ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone, notes, allowDuplicate }),
      })
      const data = await res.json().catch(() => null)
      if (res.status === 409 && data?.client) { setExisting(data.client); return }
      if (res.status === 400) { setError('Revisa el teléfono. Si no es español, ponlo con prefijo: +44…'); return }
      if (!res.ok) throw new Error()
      onSaved({ key: initial?.key ?? data.key, fullName: data.fullName, phone: data.phone, email: data.email ?? '' })
    } catch {
      setError('No hemos podido guardar la ficha. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void save()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="client-name" className={labelText}>Nombre</label>
        <input id="client-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} autoComplete="off" placeholder="Ej. Manuel García" className={field} />
      </div>
      <div>
        <label htmlFor="client-phone" className={labelText}>Teléfono</label>
        <input id="client-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setExisting(null) }} autoComplete="off" placeholder="600 111 222" className={field} />
      </div>
      <div>
        <label htmlFor="client-notes" className={labelText}>Notas (opcional)</label>
        <textarea id="client-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={3} placeholder="Ej. Prefiere por la mañana" className={field} />
      </div>

      {error && <p role="alert" className={errorBox}>{error}</p>}

      {existing ? (
        <div role="alert" className="border-2 border-[#1A3A6B] rounded-sm px-4 py-4 flex flex-col gap-3">
          <p className="font-['DM_Sans'] text-[14px] text-[#111111]">Ya tienes a {existing.fullName} con ese teléfono.</p>
          {onUseExisting && (
            <button type="button" onClick={() => onUseExisting(existing)} className={primaryButton}>{existingLabel ?? 'Ver su ficha'}</button>
          )}
          <button type="button" disabled={saving} onClick={() => void save(true)} className={ghostButton}>Crear otra ficha igualmente</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onCancel} className={ghostButton}>Cancelar</button>
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Guardando…' : submitLabel}</button>
        </div>
      )}
    </form>
  )
}
