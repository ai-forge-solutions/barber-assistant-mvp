import { redirect } from 'next/navigation'
import { getDashboardContext } from '@/lib/dashboard/context'
import NewAppointment from './NewAppointment'

export default async function NuevaCitaPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const context = await getDashboardContext()
  if (context instanceof Response) redirect('/dashboard')

  const params = await searchParams
  const text = (value: string | string[] | undefined) => typeof value === 'string' ? value : ''
  return (
    <NewAppointment
      barberIds={context.barberIds}
      initialClientKey={text(params.cliente)}
      initialBarberId={text(params.barbero)}
      initialDate={/^\d{4}-\d{2}-\d{2}$/.test(text(params.dia)) ? text(params.dia) : ''}
    />
  )
}
