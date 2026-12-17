import { useEffect, useState } from 'react'
import { useWorkflowStatus } from '../../exam-workflow/use-workflow-status'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { hasPermission } from '../../auth/auth.types'
import { useAuthentication } from '../../auth/auth-context'
import { listExamAttachments, openExamAttachment,revalidateExamAttachment } from '../exam-attachments-api'
import {
  attachmentCategoryLabels,
  type AttachmentAccess,
  type ExamAttachment,
} from '../exam-attachments.types'
import { AttachmentViewer } from './AttachmentViewer'
import { downloadExamAttachment } from '../download-attachment'
import { attachmentActionLabel, canPreviewAttachment, visibleAttachments } from '../attachment-presentation'
import { ExamAttachmentUpload } from './ExamAttachmentUpload'
import { UploadSessionsList } from '../../uploads/components/UploadSessionsList'
import { PriorStudyList } from '../../exams/components/PriorStudyList'
import { usePriorStudies } from '../../exams/use-prior-studies'

export const ExamAttachmentsModal = ({
  exam,
  onClose,
  readOnly = false,
  section,
}: {
  exam: { id: string; patientName: string; unitId: string } | null
  onClose: () => void
  readOnly?: boolean
  section?: 'documents' | 'prior'
}) => {
  const { user } = useAuthentication()
  const [prior, setPrior] = useState(section === 'prior')
  const workflow = useWorkflowStatus(readOnly || prior ? undefined : exam?.id)
  const [items, setItems] = useState<ExamAttachment[]>([])
  const [previous, setPrevious] = useState<ExamAttachment | null>(null)
  const [viewer, setViewer] = useState<AttachmentAccess | null>(null)
  const [versions, setVersions] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [uploadBusy, setUploadBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const canView = Boolean(user && hasPermission(user, 'attachments.view'))
  const canUpload = !prior && !readOnly && workflow.mutable && Boolean(user && hasPermission(user, 'attachments.upload'))
  const canRevalidate = !prior && !readOnly && !workflow.value?.isPriorExam && Boolean(user && hasPermission(user, 'documents.validation.manage'))
  const visible = visibleAttachments(items, prior, versions)
  const examId = exam?.id
  const canSeeStudies = Boolean(canView && user && hasPermission(user, 'exams.view') &&
    hasPermission(user, 'patients.view') && (prior || (!section && readOnly)))
  const studies = usePriorStudies(canSeeStudies ? examId : undefined, reload)
  const priorFiles = items.filter(item => item.current && item.priorExamRequestId && item.available !== false)
  const priorCount = priorFiles.length + (studies.history?.items.length ?? 0)
  useEffect(() => {
    if (!examId || !canView) return
    let active = true
    void listExamAttachments(examId)
      .then((records) => {
        if (active) {
          setItems(records)
          setError('')
        }
      })
      .catch(() => {
        if (active) setError('Não foi possível consultar os anexos.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [examId, canView, reload])
  const open = async (item: ExamAttachment) => {
    if (!examId) return
    setBusy(true)
    setError('')
    try {
      const access = await openExamAttachment(examId, item.id)
      if (canPreviewAttachment(access.contentType)) setViewer(access)
      else await downloadExamAttachment(access, item.name)
    } catch {
      setError(
        'Arquivo indisponível, sem autorização ou com integridade pendente. Atualize a lista e tente novamente.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Modal
        open={Boolean(exam)}
        title={prior ? 'Exames Anteriores' : 'Documentos do Exame'}
        description={prior && studies.history ? undefined : exam?.patientName}
        size="lg"
        dismissible={!busy && !uploadBusy && !viewer}
        onClose={onClose}
      >
        <div className="space-y-4">
          {!section && readOnly && (priorCount > 0 || prior || studies.failed) && <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} variant={prior ? 'outline' : 'primary'} onClick={() => setPrior(false)}>Documentos do Exame</Button>
            <Button size="sm" disabled={busy} variant={prior ? 'primary' : 'outline'} onClick={() => setPrior(true)}>Exames Anteriores ({priorCount})</Button>
          </div>}
          {canUpload && examId && exam ? (
            <>
              <ExamAttachmentUpload
                key={previous?.id ?? `new-${reload}`}
                examId={examId}
                unitId={exam.unitId}
                previous={previous}
                onBusyChange={setUploadBusy}
                onCancel={() => setPrevious(null)}
                onDone={() => {
                  setPrevious(null)
                  setLoading(true)
                  setReload((value) => value + 1)
                }}
              />
              <UploadSessionsList examId={examId} reload={reload} />
            </>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-foreground">{prior ? 'Histórico do paciente' : 'Arquivos anexados'}</h2>
            {canView ? (
              <div className="flex flex-wrap gap-2">
                {!prior && <Button size="sm" variant="ghost" onClick={() => setVersions(!versions)}>
                  {versions ? 'Mostrar vigentes' : 'Mostrar versões anteriores'}
                </Button>}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading || uploadBusy || busy}
                  onClick={() => {
                    setLoading(true)
                    setReload((value) => value + 1)
                  }}
                >
                  Atualizar
                </Button>
              </div>
            ) : null}
          </div>
          {prior && canSeeStudies && (studies.failed ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível consultar os estudos da Central. Atualize para tentar novamente.</p>
          ) : studies.history ? (
            <PriorStudyList history={studies.history} busy={busy} setBusy={setBusy} />
          ) : <p role="status" className="text-sm text-muted-foreground">Buscando estudos anteriores…</p>)}
          {prior && <h2 className="border-t pt-4 text-sm font-semibold text-foreground">
            Arquivos enviados pelo hospital{!loading && !error && ` (${priorFiles.length})`}
          </h2>}
          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
          {canView && loading ? (
            <p className="text-sm text-muted-foreground">Consultando documentos...</p>
          ) : null}
          {!canView ? (
            <p className="text-sm text-muted-foreground">
              A consulta de arquivos exige permissão de visualização de anexos.
            </p>
          ) : null}
          {canView && !loading && !error && !visible.length ? (
            <p className="text-sm text-muted-foreground">{prior ? 'O hospital ainda não enviou exames anteriores para este exame.' : 'Nenhum documento anexado.'}</p>
          ) : null}
          {canView
            ? visible
                .map((item) => (
                  <article key={item.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="break-all font-bold text-foreground">{item.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {prior ? 'Exame anterior · Somente consulta' : <>{item.category === 'HOSPITAL' ? 'Anexo do hospital' : attachmentCategoryLabels[item.category]} · Versão {item.version} · {item.current ? 'Vigente' : 'Substituída'}</>} ·{' '}
                          {(item.sizeBytes / 1024).toFixed(1)} KB
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.authorName} · {new Date(item.createdAt).toLocaleString('pt-BR')}
                        </p>
                        {item.reason ? (
                          <p className="mt-2 text-sm text-muted-foreground">{item.reason}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || uploadBusy || item.validationStatus !== 'APPROVED' || item.available === false}
                          onClick={() => void open(item)}
                        >
                          {attachmentActionLabel(item)}
                        </Button>
                {canRevalidate&&item.validationStatus!=='APPROVED'?<Button size="sm" variant="outline" disabled={busy} onClick={()=>{if(!examId)return;setBusy(true);void revalidateExamAttachment(examId,item.id).then(()=>setReload(x=>x+1)).catch(()=>setError('Não foi possível revalidar o anexo.')).finally(()=>setBusy(false))}}>Revalidar arquivo</Button>:null}
                        {canUpload && item.current && item.category !== 'HOSPITAL' ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={uploadBusy}
                            onClick={() => setPrevious(item)}
                          >
                            Substituir
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                ))
            : null}
        </div>
      </Modal>
      <AttachmentViewer
        key={viewer?.id ?? 'closed'}
        attachment={viewer}
        onClose={() => setViewer(null)}
      />
    </>
  )
}
