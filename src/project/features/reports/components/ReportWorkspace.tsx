import { ArrowLeft, CloudAlert, CloudCheck, Paperclip, Signature } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PortalBrand } from '@/portal/PortalBrand'
import { Button } from '../../../components/ui/Button'
import { brand } from '../../../config/brand'
import { ExamAttachmentsModal } from '../../attachments/components/ExamAttachmentsModal'
import { useAuthentication } from '../../auth/auth-context'
import { hasPermission } from '../../auth/auth.types'
import { StudyDownloadButton } from '../../dicom/StudyDownloadButton'
import { PatientHistoryPanel } from '../../patients/components/PatientHistoryPanel'
import { PhysicianSignatureModal } from '../../physicians/components/PhysicianSignatureModal'
import type { ReportExamSummary } from '../report.types'

interface HeaderProps {
  exam: ReportExamSummary | null
  onBack: () => void
  disabled?: boolean
}

export function ReportWorkspaceHeader({ exam, onBack, disabled }: HeaderProps) {
  const { user, refreshUser } = useAuthentication()
  const [signatureOpen, setSignatureOpen] = useState(false)
  const hospital = exam?.originUnitName || exam?.unit
  return (
    <header className="report-editor-chrome report-workspace-header border-b bg-card text-foreground">
      <div className="report-workspace-brand">
        <PortalBrand compact />
        <span>{brand.name}</span>
      </div>
      <div className="report-patient">
        <Button variant="ghost" size="icon" onClick={onBack} disabled={disabled}
          aria-label="Voltar aos exames" title="Voltar aos exames">
          <ArrowLeft size={18} />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold" title={exam?.patientName}>{exam?.patientName ?? 'Laudário'}</h1>
          {exam && <div className="text-xs leading-[1.45] text-muted-foreground">
            <p className="truncate" title={hospital}>
              <span className="sr-only">{exam.originUnitName ? 'Hospital de origem' : 'Unidade do exame'} </span>{hospital}
            </p>
            <p className="truncate" title={exam.studyDescription}>{exam.modality} · {exam.studyDescription}</p>
          </div>}
        </div>
      </div>
      <div className="report-physician">
        <span className="truncate text-sm font-medium" title={user?.fullName}>{user?.fullName}</span>
        {user?.role === 'DOCTOR' && <>
          <Button variant="outline" size="sm" leftIcon={<Signature size={16} aria-hidden="true" />}
            onClick={() => setSignatureOpen(true)} disabled={disabled}>Minha assinatura</Button>
          <PhysicianSignatureModal open={signatureOpen} required={false} onClose={() => setSignatureOpen(false)}
            onDone={async () => { await refreshUser(); setSignatureOpen(false) }} />
        </>}
      </div>
    </header>
  )
}

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

export function ReportSaveTime({ updatedAt, failed }: { updatedAt: string | null; failed: boolean }) {
  return failed ? (
    <p className="report-save-time text-destructive" role="alert"><CloudAlert size={16} />Falha ao salvar</p>
  ) : (
    <p className="report-save-time text-muted-foreground">
      <CloudCheck size={16} aria-hidden="true" />
      {updatedAt ? <span>Salvo às <time dateTime={updatedAt}>{timeFormat.format(new Date(updatedAt))}</time></span> : 'Novo laudo'}
    </p>
  )
}

interface WorkspaceProps {
  exam: ReportExamSummary | null
  templates?: ReactNode
  actions: ReactNode
  afterActions?: ReactNode
  children: ReactNode
  disabled?: boolean
}

export function ReportWorkspace({ exam, templates, actions, afterActions, children, disabled }: WorkspaceProps) {
  const { user } = useAuthentication()
  const [showAttachments, setShowAttachments] = useState(false)
  return (
    <div className={templates ? 'report-workspace report-workspace-with-templates' : 'report-workspace'}>
      {templates}
      <div className="report-editor-canvas">{children}</div>
      <aside aria-label="Ações do laudo" className="report-editor-chrome report-sidebar">
        <div className="report-actions border bg-card shadow-sm">
          {exam && user && hasPermission(user, 'attachments.view') && <>
            {hasPermission(user, 'exams.view') && <StudyDownloadButton id={exam.id} />}
            <Button variant="outline" size="sm" disabled={disabled} leftIcon={<Paperclip size={16} aria-hidden="true" />}
              onClick={() => setShowAttachments(true)} aria-haspopup="dialog">Documentos do exame</Button>
          </>}
          {exam && <PatientHistoryPanel examId={exam.id} asDialog />}
          {actions}
        </div>
        {afterActions}
      </aside>
      {showAttachments && exam && <ExamAttachmentsModal exam={exam} readOnly onClose={() => setShowAttachments(false)} />}
    </div>
  )
}
