import { Table as SurfaceTable, TableHeader as SurfaceTableHeader, TableRow as SurfaceTableRow, TableHead as SurfaceTableHead, TableBody as SurfaceTableBody, TableCell as SurfaceTableCell } from '@/components/ui/table'
import { Card as SurfaceCard } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ClipboardList, Images, LoaderCircle, UserRound } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import type { Exam, ExamPriority } from '../exam.types'
import { examReportAction } from '../exam-report-action'
import { ExamActionsMenu } from './ExamActionsMenu'
import { workflowLabels } from '../../exam-workflow/workflow.types'
import './exams-table.css'

interface ExamsTableProps {
  exams: Exam[]
  total: number
  page: number
  pageSize: number
  loading: boolean
  onPageChange: (page: number) => void
  onAction?: (action: string, exam: Exam) => void
  permissions: string[]
  isAdmin?: boolean
  renderActions?: (exam: Exam) => ReactNode
  title?: string
}

const priorityLabels: Record<ExamPriority, string> = {
  IMEDIATA: 'Imediata',
  PRIORITARIA: 'Prioritária',
  EMERGENCIA: 'Emergência',
  URGENTE: 'Urgente',
  ALTA: 'Alta',
  ROTINA: 'Rotina',
}

const priorityTone: Record<ExamPriority, string> = {
  ROTINA: 'bg-muted text-muted-foreground',
  PRIORITARIA: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  ALTA: 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
  URGENTE: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
  IMEDIATA: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  EMERGENCIA: 'bg-red-500/10 text-red-700 dark:text-red-300',
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' })
const signedStates = ['SIGNED', 'RESIGNED', 'REVALIDATED']

const calculateAge = (birthDate: string) => {
  const birth = new Date(`${birthDate}T12:00:00`)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  if (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate())) age -= 1
  return age
}

function ExamStatus({ exam }: { exam: Exam }) {
  const state = exam.workflowState
  const waiting = exam.reportingUserId && (state === 'TO_PREPARE' || state === 'READY')
  const label = waiting ? 'Atribuído' : state === 'RECALLED'
    ? exam.recallPurpose === 'COMPLEMENT' ? 'Reconvocar para complementar' : 'Reconvocar para corrigir'
    : workflowLabels[state] ?? 'A preparar'
  const signed = exam.reportCompletionId && signedStates.includes(state)
  const tone = waiting ? 'bg-violet-500' : signed ? 'bg-emerald-500' : state === 'IN_PROGRESS' ? 'bg-sky-500'
    : ['PENDING', 'RECALLED', 'REVIEW'].includes(state) ? 'bg-amber-500' : 'bg-muted-foreground/70'

  return <>
    <p className="flex items-start gap-2 font-semibold text-foreground">
      <span aria-hidden="true" className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', tone)} />
      <span>{label}{exam.archivedAt && ' · Arquivado'}</span>
    </p>
    {!exam.isPriorExam && <div className="exam-secondary mt-1">
      {signed ? (
        <span className={exam.reportSentAt ? 'text-emerald-700 dark:text-emerald-400' : undefined}>
          {exam.reportSentAt ? 'Disponível no Hospital' : exam.reportHasOrigin ? 'Pronto para envio' : 'Sem hospital de origem vinculado'}
        </span>
      ) : exam.reportingUserName ? (
        <span className="flex items-start gap-1.5" title={`Responsável: ${exam.reportingUserName}`}>
          <UserRound aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span><span className="sr-only">Responsável: </span>{exam.reportingUserName}</span>
        </span>
      ) : exam.preparedAt ? 'Preparação completa' : 'Preparação opcional'}
    </div>}
  </>
}

function ImageSummary({ exam }: { exam: Exam }) {
  const series = exam.imageSeriesCount ?? 0
  const instances = exam.imageInstanceCount ?? 0
  const receiving = exam.imageStatus === 'RECEIVING'
  const available = exam.imageStatus === 'RECEIVED' || instances > 0
  const state = receiving ? 'Recebendo imagens' : available ? 'Imagens recebidas' : 'Sem imagens'
  return <p className="exam-secondary flex items-start gap-1.5" title={state}>
    <Images className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
    <span>
      {available && !receiving ? <span className="sr-only">{state}. </span> : state}
      {(available || receiving) && <>
        {receiving && ' · '}{series} {series === 1 ? 'série' : 'séries'} · {instances} {instances === 1 ? 'instância' : 'instâncias'}
      </>}
    </span>
  </p>
}

export const ExamsTable = ({
  exams,
  total,
  page,
  pageSize,
  loading,
  onPageChange,
  onAction,
  permissions,
  isAdmin,
  renderActions,
  title = 'Exames realizados',
}: ExamsTableProps) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <SurfaceCard className="exam-queue min-w-0 gap-0 overflow-visible rounded-xl border border-border bg-card py-0 shadow-none ring-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
        <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
          {loading && <LoaderCircle className="size-4 animate-spin" aria-label="Carregando exames" />}
          {total} {total === 1 ? 'registro encontrado' : 'registros encontrados'}
        </div>
      </div>
      <SurfaceTable className="exam-table w-full table-fixed border-collapse text-left" aria-label={title} aria-busy={loading}>
        <SurfaceTableHeader>
          <SurfaceTableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
            <SurfaceTableHead scope="col" className="exam-patient">Paciente</SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-study">Estudo</SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-modality">Modalidade</SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-date">Data<span className="exam-unit-inline"> e unidade</span></SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-unit">Unidade</SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-priority">Prioridade</SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-status">Status</SurfaceTableHead>
            <SurfaceTableHead scope="col" className="exam-actions">Ações</SurfaceTableHead>
          </SurfaceTableRow>
        </SurfaceTableHeader>
        <SurfaceTableBody className={loading ? 'opacity-50' : ''}>
          {exams.map(exam => {
            const access = {
              permissions, isAdmin, isPriorExam: exam.isPriorExam, hasSignedReport: Boolean(exam.reportCompletionId),
            }
            const reportAction = loading || renderActions ? null : examReportAction(access)
            const hint = exam.isPriorExam ? 'Clique duas vezes para consultar o laudo anterior' : 'Clique duas vezes para abrir o laudário'
            const performed = new Date(exam.performedAt)
            const priority = <span className={cn('exam-priority-badge', priorityTone[exam.priority])}>{priorityLabels[exam.priority]}</span>
            const modality = <span className="exam-modality-badge" title="Modalidade">{exam.modality}</span>
            return (
              <SurfaceTableRow
                key={exam.id}
                className={cn('border-b border-border last:border-0 hover:bg-muted/40', reportAction && 'cursor-pointer')}
                title={reportAction ? hint : undefined}
                onDoubleClick={reportAction ? () => onAction?.(reportAction, exam) : undefined}
              >
                <SurfaceTableCell className="exam-patient">
                  <p className="text-sm leading-snug font-semibold text-foreground">{exam.patientName}</p>
                  {exam.socialName && <p className="exam-secondary mt-1">Nome social: {exam.socialName}</p>}
                  <p className="exam-secondary mt-1">{calculateAge(exam.birthDate)} anos · {exam.sex === 'FEMININO' ? 'Feminino' : 'Masculino'}</p>
                  {exam.patientIdentityStatus !== 'IDENTIFIED' && <p className="exam-warning">Identificação em conferência</p>}
                </SurfaceTableCell>
                <SurfaceTableCell className="exam-study">
                  <div className="space-y-1">
                    <p className="font-medium text-foreground">{exam.studyDescription}</p>
                    <div className="exam-secondary flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="exam-modality-inline">{modality}</span>
                      <span>{exam.accessionNumber || exam.orderCode || 'Sem código informado'}</span>
                    </div>
                    <ImageSummary exam={exam} />
                    {exam.isPriorExam && <p className="text-xs font-medium text-muted-foreground">Exame anterior · Somente consulta</p>}
                    {exam.normalizationStatus !== 'APPROVED' && <p className="exam-warning">Tipo de exame em conferência</p>}
                  </div>
                </SurfaceTableCell>
                <SurfaceTableCell className="exam-modality">{modality}</SurfaceTableCell>
                <SurfaceTableCell className="exam-date">
                  <time className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-medium tabular-nums" dateTime={exam.performedAt}>
                    <span>{dateFormat.format(performed)}</span>
                    <span className="exam-secondary font-normal">{timeFormat.format(performed)}</span>
                  </time>
                  <p className="exam-unit-inline exam-secondary mt-1">{exam.unit}</p>
                </SurfaceTableCell>
                <SurfaceTableCell className="exam-unit">{exam.unit}</SurfaceTableCell>
                <SurfaceTableCell className="exam-priority">{priority}</SurfaceTableCell>
                <SurfaceTableCell className="exam-status">
                  <ExamStatus exam={exam} />
                  <div className="exam-priority-inline mt-1">{priority}</div>
                </SurfaceTableCell>
                <SurfaceTableCell className="exam-actions cursor-default" title="" onDoubleClick={event => event.stopPropagation()}>
                  {renderActions ? renderActions(exam) : <ExamActionsMenu
                    {...access}
                    loading={loading}
                    patientName={exam.patientName}
                    commentCount={exam.commentCount}
                    documentCount={exam.documentCount}
                    priorExamCount={exam.priorExamCount}
                    hasImages={(exam.imageInstanceCount ?? 1) > 0}
                    canRequestPriorExams={exam.canRequestPriorExams}
                    canSendReport={Boolean(exam.reportCompletionId && !exam.reportSentAt && exam.reportHasOrigin && !exam.archivedAt && signedStates.includes(exam.workflowState))}
                    onAction={(action) => onAction?.(action, exam)}
                  />}
                </SurfaceTableCell>
              </SurfaceTableRow>
            )
          })}
        </SurfaceTableBody>
      </SurfaceTable>

      {!loading && exams.length === 0 ? (
        <div className="grid min-h-64 place-items-center px-6 py-12 text-center">
          <div>
            <span className="mx-auto grid size-12 place-items-center rounded-xl bg-background text-muted-foreground">
              <ClipboardList size={22} />
            </span>
            <p className="mt-4 font-bold text-foreground">Nenhum exame encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {renderActions ? 'Não há exames nesta fila com os filtros selecionados.' : 'Ajuste os filtros ou adicione o primeiro exame.'}
            </p>
          </div>
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>
          Página {page} de {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            leftIcon={<ChevronLeft size={16} />}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
            rightIcon={<ChevronRight size={16} />}
          >
            Próxima
          </Button>
        </div>
      </footer>
    </SurfaceCard>
  )
}
