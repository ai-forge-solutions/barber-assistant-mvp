'use client'

import { useRouter } from 'next/navigation'
import ClientForm from '@/components/dashboard/ClientForm'
import { bodyText, pageTitle } from '@/components/dashboard/styles'

export default function NuevoClientePage() {
  const router = useRouter()
  return (
    <div className="flex flex-col px-4 py-5 gap-5">
      <div className="flex flex-col gap-1">
        <h1 className={pageTitle}>Nuevo cliente</h1>
        <p className={bodyText}>Para quien te llama o viene al local. No necesita cuenta ni correo.</p>
      </div>
      <ClientForm
        submitLabel="Guardar"
        onSaved={(client) => router.replace(`/dashboard/clientes/${client.key}`)}
        onUseExisting={(client) => router.replace(`/dashboard/clientes/${client.key}`)}
        onCancel={() => router.back()}
      />
    </div>
  )
}
