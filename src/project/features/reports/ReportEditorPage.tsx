import { ReportSaveTime, ReportWorkspace, ReportWorkspaceHeader } from './components/ReportWorkspace'
import { useWorkflowStatus } from '../exam-workflow/use-workflow-status'
import { WorkflowEditorBanner } from '../exam-workflow/WorkflowEditorBanner'
import type { DocumentPresentation } from '../companies/company.types'
import type { JSONContent } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import { LoaderCircle, PenLine, Printer } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { useAuthentication } from '../auth/auth-context'
import { hasPermission } from '../auth/auth.types'
import {
  getExamReport,
  closeReportSession,
  saveExamReport,
} from './report-api'
import {useReportSession} from './use-report-session'
import { useReportOpening } from './use-report-opening'
import {Modal} from '../../components/ui/Modal'
import { reportDraftExtensions } from './report-editor.extensions'
import { reportImageTypes } from './report-images'
import { useReportImages } from './use-report-images'
import type { ReportExamSummary } from './report.types'
import { ReportToolbar } from './components/ReportToolbar'
import { ReportBandView } from './components/ReportBandView'
import './report-editor.css'
import './templates/report-templates.css'
import { CompletedReportView } from './CompletedReportView'
import { getCompletedReport, signAndSendReport, reportCompletionError, type CompletedReport } from './completed-report'

type SaveStatus = 'loading' | 'pending' | 'saving' | 'saved' | 'error'

const emptyDocument: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] }
const ReportTemplates = lazy(() => import('./templates/ReportTemplates').catch(() => ({
  // A failed catalog download must not unmount an open draft.
  default: () => <aside className="report-editor-chrome report-templates border bg-card" role="status">
    Não foi possível carregar os modelos. O editor continua disponível.
  </aside>,
})))

export const ReportEditorPage = () => {
  const { examId } = useParams()
  if (!examId) return <Navigate replace to="/dashboard" />
  return <ReportEditor key={examId} examId={examId} />
}

const ReportEditor = ({ examId }: { examId: string }) => {
  const navigate = useNavigate()
  const { user, registerContextChangeGuard } = useAuthentication()
  const workflow = useWorkflowStatus(examId)
  const [completion, setCompletion] = useState<CompletedReport | null>(null)
  const [loadedExamId, setLoadedExamId] = useState<string | null>(null)
  const [loadRevision,setLoadRevision]=useState(0)
  const [finalizing, setFinalizing] = useState(false), [finishError, setFinishError] = useState('')
  const finishingRef = useRef(false)
  const [clientId,setClientId]=useState(()=>crypto.randomUUID())
  const [leaseHeld,setLeaseHeld]=useState(false),[confirmExit,setConfirmExit]=useState(false),[exitBusy,setExitBusy]=useState(false),[exitError,setExitError]=useState('')
  const lastContentRef=useRef<JSONContent>(emptyDocument)
  const reportingDoctor = Boolean(user?.role === 'DOCTOR' && hasPermission(user, 'reports.edit'))
  const draftReady = loadedExamId === examId && !completion
  const openingError = useReportOpening({
    examId: draftReady ? examId : undefined, clientId, user, status: workflow.value, refresh: workflow.refresh, leaseHeld,
  })
  const assignedToOther = Boolean(workflow.value?.reportingUserId && workflow.value.reportingUserId !== user?.id)
  const assignedDraft = Boolean(reportingDoctor && draftReady && workflow.mutable &&
    workflow.value?.workflowState === 'IN_PROGRESS' && workflow.value.reportingUserId === user?.id)
  const canEdit = assignedDraft && leaseHeld && !exitBusy && !finalizing
  const canUploadImage = Boolean(canEdit && user && hasPermission(user, 'reports.images.upload'))
  const [presentation, setPresentation] = useState<DocumentPresentation>({
    headerText: '',
    footerText: '',
    signatureText: '',
  })
  const [exam, setExam] = useState<ReportExamSummary | null>(null)
  const [status, setStatus] = useState<SaveStatus>('loading')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [documentZoom, setDocumentZoom] = useState(1)
  const [previewHost, setPreviewHost] = useState<HTMLDivElement | null>(null)
  const loadedRef = useRef(false)
  const revisionRef = useRef(0)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const saveChainRef = useRef<Promise<void>>(Promise.resolve())

  const editor = useEditor({
    extensions: reportDraftExtensions,
    content: emptyDocument,
    editable: canEdit,
    onUpdate: ({editor:current}) => {
      if (!loadedRef.current || !canEdit) return
      lastContentRef.current=current.getJSON()
      revisionRef.current += 1
      setRevision(revisionRef.current)
      setStatus('pending')
    },
  })

  const images = useReportImages(draftReady ? editor : null, examId, clientId, canUploadImage && !confirmExit)
  const session=useReportSession({examId,clientId,enabled:assignedDraft,onHeld:setLeaseHeld,content:()=>lastContentRef.current})

  const queueSave = useCallback(
    (content: JSONContent, targetRevision: number) => {
      if (!examId || !canEdit || finishingRef.current) return Promise.resolve()
      setStatus('saving')
      const operation = saveChainRef.current
        .catch(() => undefined)
        .then(async () => {
          if (finishingRef.current) return
          try {
            const result = await saveExamReport(examId, content,clientId)
            setUpdatedAt(result.updatedAt)
            if (revisionRef.current === targetRevision) setStatus('saved')
          } catch {
            if (revisionRef.current === targetRevision) setStatus('error')
          }
        })
      saveChainRef.current = operation
      return operation
    },
    [canEdit, examId,clientId],
  )

  const saveNow = useCallback(() => {
    if (!editor || status === 'loading' || status === 'saving' || !canEdit) return
    void queueSave(editor.getJSON(), revisionRef.current)
  }, [canEdit, editor, queueSave, status])

  useEffect(() => {
    editor?.setEditable(canEdit, false)
  }, [canEdit, editor])

  useEffect(() => {
    if (!editor || !examId) return
    let active = true
    void getCompletedReport(examId)
      .then(async (finalized) => {
        if (!active) return
        if (finalized) {
          setCompletion(finalized)
          setStatus('saved')
          return
        }
        const report = await getExamReport(examId)
        if (!active) return
        editor.commands.setContent(report.content)
        lastContentRef.current=report.content
        loadedRef.current = true
        setExam(report.exam)
        setPresentation(report.presentation)
        setUpdatedAt(report.updatedAt)
        setStatus('saved')
        setLoadedExamId(examId)
      })
      .catch(() => {
        if (active) setStatus('error')
      })
    return () => {
      active = false
      loadedRef.current = false
    }
  }, [editor, examId,loadRevision])



  useEffect(() => {
    if (!editor || revision === 0 || status !== 'pending' || !canEdit) return
    const timeout = window.setTimeout(() => {
      void queueSave(editor.getJSON(), revision)
    }, 700)
    return () => window.clearTimeout(timeout)
  }, [canEdit, editor, queueSave, revision, status])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return
      event.preventDefault()
      saveNow()
    }
    const protectUnsavedChanges = (event: BeforeUnloadEvent) => {
      if (!finishingRef.current && !images.uploading && status !== 'pending' && status !== 'saving') return
      event.preventDefault()
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('beforeunload', protectUnsavedChanges)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('beforeunload', protectUnsavedChanges)
    }
  }, [saveNow, status, images.uploading])

  useEffect(
    () =>
      registerContextChangeGuard(async () => {
        if (images.uploading) throw new Error('Aguarde o envio das imagens antes de trocar de unidade.')
        if (finishingRef.current) throw new Error('Aguarde a finalização do laudo antes de trocar o contexto.')
        if (!editor || !examId || !loadedRef.current || !leaseHeld) return
        editor.setEditable(false, false)
        const restore = () => {
          if (!editor.isDestroyed) editor.setEditable(canEdit, false)
        }
        try {
          await saveChainRef.current
          await closeReportSession(examId,clientId,editor.getJSON())
          setLeaseHeld(false);workflow.refresh()
          setStatus('saved')
          return restore
        } catch (error) {
          setStatus('error')
          restore()
          throw error
        }
      }),
    [canEdit, editor, examId, registerContextChangeGuard, leaseHeld,clientId,workflow,images.uploading],
  )

  useEffect(() => {
    if (!examId || !['SIGNED','RESIGNED','REVIEW','REVALIDATED'].includes(workflow.value?.workflowState??'') || completion) return
    let active = true
    void getCompletedReport(examId).then(result => { if (active) setCompletion(result) }).catch(() => undefined)
    return () => { active = false }
  }, [examId, workflow.value?.workflowState, completion])

  const finish = async () => {
    if (!editor || !exam || finishingRef.current || images.uploading || !canEdit || confirmExit) return
    finishingRef.current = true
    setFinalizing(true)
    setFinishError('')
    editor.setEditable(false, false)
    try {
      await saveChainRef.current
      setStatus('saving')
      const saved = await saveExamReport(examId, editor.getJSON(), clientId)
      setUpdatedAt(saved.updatedAt)
      setStatus('saved')
      const result = await signAndSendReport(examId, saved.contentHash, clientId)
      setCompletion(result)
      workflow.refresh()
    } catch (failure) {
      setStatus(current => current === 'saving' ? 'error' : current)
      setFinishError(reportCompletionError(failure))
    } finally {
      finishingRef.current = false
      setFinalizing(false)
    }
  }

  const leave=useCallback(async(forced=false)=>{
    if(!examId || !editor || exitBusy || finishingRef.current)return
    setExitBusy(true);setExitError('');editor.setEditable(false, false)
    try{await saveChainRef.current;await closeReportSession(examId,clientId,editor.getJSON());setLeaseHeld(false);setStatus('saved');navigate('/my-queue',{replace:true,state:forced?{message:'Laudo salvo. Edição encerrada pela administração.'}:undefined})}
    catch{setExitError('Não foi possível salvar e encerrar. Mantenha o painel aberto e tente novamente.');setExitBusy(false)}
  },[examId,editor,clientId,exitBusy,navigate])
  useEffect(()=>{
    if(!session.releaseReason || exitBusy || exitError || finalizing || completion)return
    let active=true
    queueMicrotask(()=>{if(active)void leave(true)})
    return()=>{active=false}
  },[session.releaseReason,exitBusy,exitError,leave,finalizing,completion])

  if (workflow.value?.isPriorExam) return <Navigate replace to={`/history/${examId}/reports${window.location.search}`} />
  if (!editor) return null
  if (completion) return <CompletedReportView layout="editor" document={completion} canSend={Boolean(user?.permissions.includes('reports.deliver'))}
    onBack={() => navigate('/dashboard')} onRevisionStarted={()=>window.location.reload()} onSent={sentAt => setCompletion(current => current ? { ...current, sentAt } : current)} />

  const locked = Boolean(workflow.value?.editingUserId && workflow.value.editingUserId !== user?.id)
  const canTakeOver = reportingDoctor && assignedToOther && workflow.mutable && workflow.value?.workflowState === 'TYPED' && !locked
  const header = <ReportWorkspaceHeader exam={exam} disabled={images.uploading || finalizing || exitBusy}
    onBack={() => leaseHeld ? setConfirmExit(true) : navigate('/dashboard')} />
  const banner = <WorkflowEditorBanner alertsOnly id={examId} status={workflow.value} canTakeOver={canTakeOver} onChange={() => {
    setClientId(crypto.randomUUID())
    setLoadedExamId(null)
    setLoadRevision(n => n + 1)
    workflow.refresh()
  }} />

  if (status === 'error' && !exam) return (
    <main className="min-h-screen bg-muted">
      {header}
      {banner}
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <h1 className="text-xl font-semibold">Laudário</h1>
        {locked ? <p>Aguarde o encerramento da sessão para abrir o laudo.</p>
          : canTakeOver ? <p>Outro médico digitou este laudo. Para assumir a edição, informe a justificativa acima.</p>
          : <Alert variant="error">Não foi possível carregar o laudo. Verifique o acesso e a conexão.</Alert>}
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => navigate('/dashboard')}>Voltar aos exames</Button>
          {!canTakeOver && <Button onClick={() => window.location.reload()}>Atualizar página</Button>}
        </div>
      </div>
    </main>
  )

  return (
    <main className="report-editor-page min-h-screen bg-muted" data-report-editor="" {...images.dropHandlers}>
      {header}
      {banner}
      {openingError && !assignedDraft && !exitBusy && <Alert variant="error" className="report-editor-chrome items-center">
        <span className="flex-1">{openingError}</span>
        <Button size="sm" variant="outline" onClick={() => window.location.reload()}>Atualizar página</Button>
      </Alert>}
      {session.error && <p role="alert" className="report-editor-chrome p-4 text-sm text-destructive">{session.error}</p>}
      {session.releaseReason && <aside role="alert" className="report-editor-chrome border-b p-4 text-sm">Encerramento solicitado pela administração: {session.releaseReason}. Salvando o conteúdo antes de sair.{exitError && <><p>{exitError}</p><Button disabled={exitBusy} onClick={()=>void leave(true)}>Tentar salvar e encerrar</Button></>}</aside>}
      <div className="report-editor-chrome report-formatting sticky top-0 z-20 border-b bg-card">
        <ReportToolbar
          editor={editor}
          uploadingImage={images.uploading}
          zoom={documentZoom}
          onSave={saveNow}
          onInsertImage={() => imageInputRef.current?.click()}
          onZoomIn={() => setDocumentZoom((value) => Math.min(2, value + 0.25))}
          onZoomOut={() => setDocumentZoom((value) => Math.max(0.75, value - 0.25))}
          onResetZoom={() => setDocumentZoom(1)}
          editable={canEdit}
          canUploadImage={canUploadImage}
        />
        {finishError && <Alert variant="error" className="items-center">
          <span className="flex-1">{finishError}</span>
          <Button size="sm" variant="outline" onClick={() => setFinishError('')}>Fechar</Button>
        </Alert>}
        {images.uploading && <p role="status" className="flex items-center gap-2 border-b bg-card px-6 py-2 text-sm">
          <LoaderCircle className="animate-spin" size={16} /> Inserindo imagens no laudo…
        </p>}
        {images.error && <Alert variant="error" className="items-center">
          <span className="flex-1">{images.error}</span>
          <Button size="sm" variant="outline" onClick={images.clearError}>Fechar</Button>
        </Alert>}
      </div>
      <input
        ref={imageInputRef}
        type="file"
        accept={reportImageTypes.join(',')}
        multiple
        disabled={!canUploadImage || images.uploading}
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void images.insert(Array.from(event.target.files))
          event.target.value = ''
        }}
      />

      <ReportWorkspace exam={exam} disabled={finalizing} templates={canEdit && exam && previewHost &&
        !confirmExit && !images.uploading && !session.releaseReason && (
          <Suspense fallback={<div role="status" className="report-editor-chrome report-templates border bg-card">Carregando modelos…</div>}>
            <ReportTemplates editor={editor} exam={exam} previewHost={previewHost} />
          </Suspense>
        )} actions={<>
        {user?.role === 'DOCTOR' && hasPermission(user, 'reports.finalize') && (
          <Button className="report-sign" disabled={!canEdit || images.uploading || !exam || confirmExit}
            leftIcon={<PenLine size={16} aria-hidden="true" />} loading={finalizing}
            loadingText="Assinando e enviando…" onClick={() => void finish()}>
            Assinar e enviar
          </Button>
        )}
        <Button variant="outline" disabled title="Assine o laudo para imprimir a versão liberada"
          leftIcon={<Printer size={16} aria-hidden="true" />}>Imprimir</Button>
        <ReportSaveTime updatedAt={updatedAt} failed={status === 'error'} />
      </>}>
        {images.dragging && <p role="status" className="report-drop-notice report-editor-chrome">Solte a imagem para inserir no laudo</p>}
        <article
          data-dragging={images.dragging}
          className="report-document mx-auto min-h-[1120px] bg-white px-8 py-12 shadow-sm sm:px-16 sm:py-16"
          style={{ zoom: documentZoom }}
        >
          {presentation.reportLayout ? <ReportBandView side="header" band={presentation.reportLayout.header} />
            : presentation.headerText && <p className="mb-8 whitespace-pre-line text-center font-semibold">
            {presentation.headerText}
          </p>}
          <div className="report-draft-body">
            <div ref={setPreviewHost} className="report-template-preview report-editor-chrome" />
            <EditorContent editor={editor} />
          </div>
          {presentation.reportLayout ? <ReportBandView side="footer" band={presentation.reportLayout.footer} />
            : presentation.footerText && <p className="mt-12 whitespace-pre-line text-center text-xs text-muted-foreground">
            {presentation.footerText}
          </p>}
        </article>
      </ReportWorkspace>
      <Modal open={confirmExit} title="Salvar e sair do laudário" description="O conteúdo será mantido como Digitado, no seu nome." onClose={()=>{if(!exitBusy)setConfirmExit(false)}} dismissible={!exitBusy}>
        {exitError&&<p role="alert" className="text-destructive">{exitError}</p>}<div className="flex justify-end gap-3"><Button variant="outline" disabled={exitBusy} onClick={()=>setConfirmExit(false)}>Continuar laudando</Button><Button disabled={exitBusy} onClick={()=>void leave()}>{exitBusy?'Salvando…':'Salvar e sair'}</Button></div>
      </Modal>
    </main>
  )
}
