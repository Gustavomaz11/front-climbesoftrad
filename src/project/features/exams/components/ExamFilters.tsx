import { Input as SurfaceInput } from '@/components/ui/input'
import { NativeSelect as SurfaceNativeSelect } from '@/components/ui/native-select'
import { Card as SurfaceCard } from '@/components/ui/card'
import { Search, X } from 'lucide-react'
import type { ExamFiltersValue, ExamPeriod } from '../exam.types'
import { workflowLabels, type WorkflowState } from '../../exam-workflow/workflow.types'

interface ExamFiltersProps {
  value: ExamFiltersValue
  onChange: (value: ExamFiltersValue) => void
  personal?: boolean
}

const periods: ExamPeriod[] = [7, 15, 30]

export const ExamFilters = ({ value, onChange, personal = false }: ExamFiltersProps) => {
  const hasFilters = Boolean(value.periodDays || value.examDate || value.patientName || value.workflowState || value.queue)

  return (
    <SurfaceCard aria-label="Filtros de exames" className="gap-0 rounded-xl border border-border bg-card p-3 shadow-none ring-0 sm:p-4">
      <div className={personal ? 'exam-filters is-personal' : 'exam-filters'}>
        {!personal && (
          <label className="exam-filter-queue">
            Fila
            <SurfaceNativeSelect
              className="h-9 truncate rounded-lg pr-8"
              value={value.queue ?? 'ACTIVE'}
              onChange={event => onChange({ ...value, queue: event.target.value as ExamFiltersValue['queue'] })}
            >
              <option value="ACTIVE">Exames ativos</option>
              <option value="PREPARATION">Preparação / pendências</option>
              <option value="HISTORY">Histórico / cancelados</option>
              <option value="ARCHIVED">Arquivados</option>
              <option value="ALL">Todos</option>
            </SurfaceNativeSelect>
          </label>
        )}
        <label className="exam-filter-state">
          Estado
          <SurfaceNativeSelect
            className="h-9 truncate rounded-lg pr-8"
            value={value.workflowState ?? ''}
            onChange={event => onChange({ ...value, workflowState: event.target.value ? event.target.value as WorkflowState : undefined })}
          >
            <option value="">Todos os estados</option>
            {Object.entries(workflowLabels).map(([state, label]) => <option key={state} value={state}>{label}</option>)}
          </SurfaceNativeSelect>
        </label>
        <div className="exam-filter-patient">
          <label htmlFor="patient-search">Nome do paciente</label>
          <div className="relative">
            <Search aria-hidden="true" size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <SurfaceInput
              id="patient-search"
              value={value.patientName}
              onChange={event => onChange({ ...value, patientName: event.target.value })}
              placeholder="Buscar paciente..."
              className="h-9 w-full rounded-lg pl-9"
            />
          </div>
        </div>
        <div className="exam-filter-date">
          <label htmlFor="exam-date">Data do exame</label>
          <SurfaceInput
            id="exam-date"
            type="date"
            value={value.examDate}
            onChange={event => onChange({ ...value, examDate: event.target.value, periodDays: undefined })}
            className="h-9 w-full rounded-lg"
          />
        </div>
        <div className="exam-filter-period">
          <span>Período</span>
          <div className="flex gap-1.5">
            {periods.map(period => (
              <button
                key={period}
                type="button"
                aria-pressed={value.periodDays === period}
                onClick={() => onChange({ ...value, periodDays: value.periodDays === period ? undefined : period, examDate: '' })}
                className="h-9 flex-1 whitespace-nowrap rounded-lg border border-border px-2 text-foreground transition hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {period} dias
              </button>
            ))}
            <button
              type="button"
              aria-label="Limpar filtros"
              title="Limpar filtros"
              disabled={!hasFilters}
              onClick={() => onChange({ examDate: '', patientName: '' })}
              className="flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-2 hover:bg-muted hover:text-foreground disabled:opacity-40"
            >
              <X aria-hidden="true" size={16} />
              <span>Limpar</span>
            </button>
          </div>
        </div>
      </div>
    </SurfaceCard>
  )
}
