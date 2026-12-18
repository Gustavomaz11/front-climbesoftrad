import { PageHeading } from '@/portal/PageHeading'
import { StatCard } from '@/portal/StatCard'
import { Clock3, Send } from 'lucide-react'

import { workspaceDocumentUrl } from '../companies/company-request-context'
import { ExamWorkflowModal } from '../exam-workflow/ExamWorkflowModal'
import { WorkflowNotifications } from '../exam-workflow/WorkflowNotifications'
import { getExamWorkflow } from '../exam-workflow/workflow-api'
import { FileCheck2, FilePlus2, Plus, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { hasPermission, type AuthenticatedUser } from '../auth/auth.types'
import { ExamCommentsModal } from '../comments/components/ExamCommentsModal'
import { ExamAttachmentsModal } from '../attachments/components/ExamAttachmentsModal'
import { listExams } from './exams-api'
import type { Exam, ExamFiltersValue } from './exam.types'

import { CreateExamModal } from './components/CreateExamModal'

import { ExamFilters } from './components/ExamFilters'
import { ExamsTable } from './components/ExamsTable'
import { SendReportModal } from '../reports/SendReportModal'
import { RequestPriorExamsModal } from './components/RequestPriorExamsModal'
import { downloadStudy, studyDownloadError } from '../dicom/download-study'
import './exams-dashboard.css'

interface ExamsDashboardProps {
  user: AuthenticatedUser
  onLogout: () => void
  personal?: boolean
}

const pageSize = 10
const initialFilters: ExamFiltersValue = { examDate: '', patientName: '' }

export const ExamsDashboard = ({ user, personal = false }: ExamsDashboardProps) => {
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [filters, setFilters] = useState<ExamFiltersValue>(initialFilters)
  const [exams, setExams] = useState<Exam[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [notification, setNotification] = useState<string | null>(null)
  const [commentExam, setCommentExam] = useState<Exam | null>(null)
  const [attachments, setAttachments] = useState<{ exam: Exam; section: 'documents' | 'prior' } | null>(null)
  const [workflowExam, setWorkflowExam] = useState<Exam | null>(null)
  const [deliveryExam, setDeliveryExam] = useState<Exam | null>(null)
  const [priorExam, setPriorExam] = useState<Exam | null>(null)
  const { examDate, patientName, periodDays, workflowState, queue } = filters
  const general = user.role === 'DOCTOR' || !queue || queue === 'ACTIVE' || queue === 'PREPARATION'
  const assignment = personal ? 'MINE' : general ? 'UNASSIGNED' : undefined

  useEffect(() => {
    let active = true
    let requestVersion = 0
    const load = (showLoading: boolean) => {
      const currentRequest = ++requestVersion
      if (showLoading) {
        setLoading(true)
        setLoadError(false)
      }

      void listExams({ examDate, patientName, periodDays, workflowState, queue, page, pageSize, assignment })
        .then((result) => {
          if (!active || currentRequest !== requestVersion) return
          const lastPage = Math.max(1, Math.ceil(result.total / pageSize))
          if (page > lastPage) setPage(lastPage)
          setExams(result.items)
          setTotal(result.total)
          setLoadError(false)
        })
        .catch(() => {
          if (active && currentRequest === requestVersion) setLoadError(true)
        })
        .finally(() => {
          if (active && currentRequest === requestVersion) setLoading(false)
        })
    }

    const timeout = window.setTimeout(
      () => {
        load(true)
      },
      patientName ? 320 : 0,
    )
    const presencePolling = window.setInterval(() => load(false), 5_000)
    const refreshOnReturn = () => {
      if (document.visibilityState === 'visible') load(false)
    }
    window.addEventListener('focus', refreshOnReturn)
    document.addEventListener('visibilitychange', refreshOnReturn)

    return () => {
      active = false
      window.clearTimeout(timeout)
      window.clearInterval(presencePolling)
      window.removeEventListener('focus', refreshOnReturn)
      document.removeEventListener('visibilitychange', refreshOnReturn)
    }
  }, [examDate, patientName, periodDays, workflowState, queue, page, reloadVersion, assignment])

  useEffect(() => {
    if (!notification) return
    const timeout = window.setTimeout(() => setNotification(null), 3500)
    return () => window.clearTimeout(timeout)
  }, [notification])

  const changeFilters = (nextFilters: ExamFiltersValue) => {
    setPage(1)
    setFilters(nextFilters)
  }

  const handleExamAction = (action: string, exam: Exam) => {
    if (action === 'Baixar Exame') {
      setNotification('Preparando o download do DICOM…')
      void downloadStudy(exam.id).then(() => setNotification(null))
        .catch(failure => setNotification(studyDownloadError(failure)))
      return
    }
    if (action === 'Consultar laudo anterior' || action === 'Consultar prescrição anterior') {
      const kind = action === 'Consultar laudo anterior' ? 'reports' : 'prescriptions'
      window.open(workspaceDocumentUrl(`/history/${exam.id}/${kind}`, user.activeCompany!.id, exam.unitId), '_blank', 'noopener,noreferrer')
      return
    }
    if (action === 'Anexar arquivos' || action === 'Documentos do Exame' || action === 'Exames Anteriores') {
      setAttachments({ exam, section: action === 'Exames Anteriores' ? 'prior' : 'documents' })
      return
    }
    if (action === 'Enviar laudo ao hospital') { setDeliveryExam(exam); return }
    if (action === 'Solicitar Exames Anteriores') { setPriorExam(exam); return }
    if (action === 'Abrir laudário') {
      window.open(
        workspaceDocumentUrl(`/reports/${exam.id}`, user.activeCompany!.id, exam.unitId),
        '_blank',
        'noopener,noreferrer',
      )
      return
    }

    if (action === 'Prescrição Médica') {
      window.open(
        workspaceDocumentUrl(`/prescriptions/${exam.id}`, user.activeCompany!.id, exam.unitId),
        '_blank',
        'noopener,noreferrer',
      )
      return
    }

    if (action === 'Inserir comentário') {
      setCommentExam(exam)
      return
    }

    setNotification(`${action}: ${exam.patientName} selecionado.`)
  }

  const updateCommentCount = useCallback((examId: string, commentCount: number) => {
    setExams((current) =>
      current.map((exam) => (exam.id === examId ? { ...exam, commentCount } : exam)),
    )
  }, [])

  return (
    <div className="contents">

      <div className="min-w-0 flex-1">


        <main className="exam-dashboard mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <PageHeading eyebrow="Central de laudos" title={personal ? 'Minha fila' : 'Fila de exames'} description={personal ? 'Exames sob sua responsabilidade. Após a assinatura, consulte o histórico em Meus laudos.' : user.role === 'DOCTOR' ? 'Ao abrir o laudário de um exame disponível, você assume o exame e ele passa para Minha fila.' : 'Consulte os estudos recebidos, elabore os laudos e encaminhe os resultados aos hospitais.'} actions={!personal && hasPermission(user,'exams.create') ? <Button onClick={() => setCreateModalOpen(true)} leftIcon={<Plus size={16} />}>Adicionar exame</Button> : undefined} />
          <div className="exam-overview">
            <StatCard label="Exames encontrados" value={total} icon={FilePlus2} loading={loading} hint="Conforme os filtros selecionados" />
            <StatCard label="Em elaboração" value={exams.filter(exam => exam.workflowState === 'IN_PROGRESS').length} icon={Clock3} tone="blue" loading={loading} hint="Exames desta página" />
            <StatCard label="Laudos finalizados" value={exams.filter(exam => exam.reportCompletionId).length} icon={FileCheck2} tone="violet" loading={loading} hint="Exames desta página" />
            <StatCard label="Aguardando envio" value={exams.filter(exam => exam.reportCompletionId && !exam.reportSentAt && exam.reportHasOrigin && !exam.archivedAt && ['SIGNED','RESIGNED','REVALIDATED'].includes(exam.workflowState)).length} icon={Send} tone="amber" loading={loading} hint="Exames desta página" />
          </div>

          <div className="space-y-4">
            <WorkflowNotifications refreshVersion={reloadVersion} onOpen={id => { void getExamWorkflow(id).then(data => setWorkflowExam(data.exam)).catch(() => setNotification('Não foi possível abrir a preparação.')) }} />
            <ExamFilters value={filters} onChange={changeFilters} personal={personal} />
            {loadError ? (
              <Alert variant="error" className="items-center">
                <span className="flex-1">Não foi possível carregar os exames.</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setReloadVersion((value) => value + 1)}
                  leftIcon={<RefreshCw size={15} />}
                >
                  Tentar novamente
                </Button>
              </Alert>
            ) : null}
            <ExamsTable
              exams={exams}
              total={total}
              page={page}
              pageSize={pageSize}
              loading={loading}
              permissions={user.permissions}
              isAdmin={user.role === 'ADMIN'}
              onPageChange={setPage}
              onAction={handleExamAction}
            />
          </div>
        </main>
      </div>

      {deliveryExam && <SendReportModal exam={deliveryExam} onClose={() => setDeliveryExam(null)} onDone={() => { setDeliveryExam(null); setNotification('Laudo enviado ao hospital de origem.'); setReloadVersion(value => value + 1) }} />}
      {priorExam && <RequestPriorExamsModal key={priorExam.id} exam={priorExam} onClose={() => setPriorExam(null)} onDone={() => {
        setPriorExam(null)
        setNotification('Solicitação de exames anteriores enviada ao hospital.')
      }} />}
      <CreateExamModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={() => {
          setPage(1)
          setFilters(initialFilters)
          setReloadVersion((value) => value + 1)
          setNotification('Exame cadastrado com sucesso.')
        }}
      />

      <ExamCommentsModal
        key={commentExam?.id ?? 'comments-closed'}
        exam={commentExam}
        onClose={() => setCommentExam(null)}
        onCountChange={updateCommentCount}
      />

      {attachments && <ExamAttachmentsModal exam={attachments.exam} section={attachments.section}
        readOnly={attachments.exam.isPriorExam} onClose={() => { setAttachments(null); setReloadVersion(n => n + 1) }} />}
      {workflowExam ? <ExamWorkflowModal key={workflowExam.id} exam={workflowExam} onClose={() => { setWorkflowExam(null); setReloadVersion(n => n + 1) }} onDocuments={() => { setAttachments({ exam: workflowExam, section: 'documents' }); setWorkflowExam(null); setReloadVersion(n => n + 1) }} /> : null}

      {notification ? (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-[60] max-w-sm rounded-xl border bg-popover px-4 py-3 text-sm font-semibold text-popover-foreground shadow-xl"
        >
          {notification}
        </div>
      ) : null}
    </div>
  )
}
