import { Link } from 'react-router-dom'
import { UserRound } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { workflowLabels, type WorkflowState } from '../features/exam-workflow/workflow.types'
import { workspaceDocumentUrl } from '../features/companies/company-request-context'
import { useAuthentication } from '../features/auth/auth-context'
import type { HospitalReport } from './hospital-api'

const labels: Record<WorkflowState, string> = {
  ...workflowLabels,
  READY: 'Pronto para laudar',
  REVIEW: 'Em reavaliação',
  RECALLED: 'Reconvocação',
}

export function HospitalReportStatus({ state }: { state: WorkflowState }) {
  const tone = ['SIGNED', 'RESIGNED', 'REVALIDATED'].includes(state) ? 'text-emerald-700 dark:text-emerald-400'
    : state === 'IN_PROGRESS' ? 'text-blue-700 dark:text-blue-300'
      : state === 'CANCELLED' ? 'text-destructive'
        : ['REVIEW', 'PENDING', 'RECALLED'].includes(state) ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'
  return <Badge variant="outline" className={`h-auto max-w-full gap-1.5 whitespace-normal text-left ${tone}`}>
    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
    {labels[state] ?? 'Enviado'}
  </Badge>
}

export function HospitalReportProgress({ report, unitId, details = false }: {
  report: HospitalReport; unitId: string; details?: boolean
}) {
  const { user } = useAuthentication()
  const company = user?.activeCompany
  const result = report.resultId && company && user.permissions.includes('hospital.results.view')
    ? workspaceDocumentUrl('/results/' + report.resultId, company.id, unitId) : null
  const awaiting = report.workflowState === 'TO_PREPARE' || report.workflowState === 'READY'
  return <div className="space-y-1.5 text-xs whitespace-normal">
    <HospitalReportStatus state={report.workflowState} />
    {report.physicianName ? (
      <p className="flex items-start gap-1.5 break-words font-medium">
        <UserRound className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0"><span className="sr-only">Médico responsável </span>{report.physicianName}</span>
      </p>
    ) : awaiting && <p className="text-muted-foreground">Aguardando médico</p>}
    {details && report.startedAt && report.physicianName && <p className="text-muted-foreground">
      Assumido em {new Date(report.startedAt).toLocaleString('pt-BR')}
    </p>}
    {report.deliveredAt && <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
      {result ? <Link to={result} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">
        Abrir laudo recebido{report.version && ` · v${report.version}`}
      </Link> : 'Laudo recebido'}
      {details && <span>Disponível desde {new Date(report.deliveredAt).toLocaleString('pt-BR')}</span>}
    </p>}
  </div>
}
