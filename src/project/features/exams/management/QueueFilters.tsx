import { ListFilter, Search, Stethoscope } from 'lucide-react'
import { NativeSelect } from '@/components/ui/native-select'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { physicianQueues, type QueueCount, type QueuePhysician, type QueueScope } from './exam-queue-api'

export interface QueueFiltersValue {
  scope: QueueScope
  physician: string
  search: string
}

interface Props {
  value: QueueFiltersValue
  onChange: (value: QueueFiltersValue) => void
  counts?: QueueCount[]
  doctors: QueuePhysician[]
}

export const QueueFilters = ({ value, onChange, counts, doctors }: Props) => {
  const { available, assigned, choices } = physicianQueues(doctors, counts ?? [])
  const tabs = [
    { scope: 'UNASSIGNED', label: 'Sem atribuição', icon: ListFilter, count: available },
    { scope: 'ASSIGNED', label: 'Filas dos médicos', icon: Stethoscope, count: assigned },
  ] as const
  return <div className="mb-4 flex flex-wrap items-center gap-3">
    <div className="flex max-w-full flex-auto items-stretch gap-1 rounded-xl border bg-muted/40 p-1 sm:flex-none" role="group" aria-label="Fila">
      {tabs.map(({ scope, label, icon: Icon, count }) => {
        const active = scope === value.scope
        return <button type="button" key={scope} aria-pressed={active} onClick={() => onChange({ ...value, scope, physician: '' })}
          className={cn('flex min-h-9 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-xs font-medium sm:flex-auto sm:px-3 sm:text-sm',
            active ? 'bg-background text-foreground shadow-sm ring-1 ring-border' : 'text-muted-foreground hover:text-foreground')}>
          <Icon aria-hidden="true" className="hidden size-4 sm:block" />{label}
          <span className={cn('min-w-5 rounded-md px-1.5 text-xs leading-5 font-semibold tabular-nums',
            active ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300' : 'bg-muted')}>{counts ? count : '…'}</span>
        </button>
      })}
    </div>
    {value.scope === 'ASSIGNED' && <div className="min-w-0 flex-1 basis-64">
      <NativeSelect aria-label="Fila do médico" className="h-10 truncate rounded-lg" value={value.physician}
        onChange={event => onChange({ ...value, physician: event.target.value })}>
        <option value="">Todos os médicos</option>
        {choices.map(doctor => <option key={doctor.userId} value={doctor.userId}>
          {doctor.name}{doctor.crm && ' · CRM ' + doctor.crm} ({doctor.total})
        </option>)}
      </NativeSelect>
    </div>}
    <div className="relative ml-auto w-full min-w-0 sm:w-72">
      <Search className="absolute top-3 left-3 size-4 text-muted-foreground" aria-hidden="true" />
      <Input type="search" className="h-10 rounded-lg pl-9" value={value.search} maxLength={120}
        aria-label="Buscar paciente" placeholder="Buscar paciente" onChange={event => onChange({ ...value, search: event.target.value })} />
    </div>
  </div>
}
