import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { useEffect, useState } from 'react'
import { ArrowLeft, CircleCheck, FileDown, Printer, Send } from 'lucide-react'
import { ReportWorkspace, ReportWorkspaceHeader } from './components/ReportWorkspace'
import { Button } from '../../components/ui/Button'
import { SendReportModal } from './SendReportModal'
import { DocumentSignatureBlock } from '../physicians/components/DocumentSignatureBlock'
import { reportEditorExtensions } from './report-editor.extensions'
import type { CompletedReport, ReportLayout } from './completed-report'
import './report-editor.css'
import {ReportLifecyclePanel} from './ReportLifecyclePanel'
import {useAuditedReportPrint} from './use-audited-report-print'
import type {ReportHistory} from './report-lifecycle-api'

function useReportImageStatus(editor: Editor | null) {
  const [result, setResult] = useState<{ editor: Editor; state: 'loading' | 'ready' | 'error' } | null>(null)
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const images = Array.from(editor.view.dom.querySelectorAll('img'))
    const check = () => {
      const failed = images.some(image => image.complete && !image.naturalWidth)
      setResult({ editor, state: failed ? 'error' : images.every(image => image.complete) ? 'ready' : 'loading' })
    }
    images.forEach(image => {
      image.addEventListener('load', check)
      image.addEventListener('error', check)
    })
    check()
    return () => images.forEach(image => {
      image.removeEventListener('load', check)
      image.removeEventListener('error', check)
    })
  }, [editor])
  return result?.editor === editor ? result.state : 'loading'
}

function deliveryDate(value: string) {
  const date = new Date(value)
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${date.toLocaleDateString('pt-BR')} às ${time}`
}

function HospitalDelivery({ document }: { document: CompletedReport }) {
  const name = document.physician.name.trim()
  const signer = /^Dra\.?\s/i.test(name) ? 'pela ' + name : 'pelo Dr. ' + name.replace(/^Dr\.?\s+/i, '')
  return (
    <div className="report-editor-chrome mb-3 text-sm leading-6" role="status">
      <p className="flex items-start gap-2">
        <CircleCheck size={16} aria-hidden="true" className="mt-1 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          {document.sentAt && (
            <>Laudo enviado em <time dateTime={document.sentAt}>{deliveryDate(document.sentAt)}</time> - </>
          )}
          Assinado {signer}
        </span>
      </p>
      {document.revisionReason && <p className="mt-1 text-muted-foreground">Motivo da correção: {document.revisionReason}</p>}
    </div>
  )
}

export const CompletedReportView = ({
  document,
  onBack,
  canSend = false,
  onSent,
  onRevisionStarted,
  readOnly = false,
  layout = 'standard',
}: {
  document: CompletedReport
  onBack: () => void
  canSend?: boolean
  onSent?: (sentAt: string) => void
  onRevisionStarted?:()=>void
  readOnly?: boolean
  layout?: ReportLayout
}) => {
  const inEditor = layout === 'editor'
  const editor = useEditor(
    { extensions: reportEditorExtensions, content: document.content, editable: false },
    [document.id],
  )
  const [confirm, setConfirm] = useState(false)
  const [loadedSignatureId,setLoadedSignatureId]=useState<string|null>(null)
  const signatureReady=!document.signature || loadedSignatureId===document.signature.id
  const imageStatus = useReportImageStatus(editor)
  const printReady = signatureReady && imageStatus === 'ready'
  const [history,setHistory]=useState<ReportHistory|null>(null)
  const printing=useAuditedReportPrint(document.id,printReady)
  const printActions = <>
    <Button variant="outline" disabled={!printReady||printing.busy} onClick={() => void printing.print()} leftIcon={<Printer size={16} />}>
      Imprimir
    </Button>
    <Button variant="outline" title="Na janela de impressão, selecione Salvar como PDF" disabled={!printReady||printing.busy}
      leftIcon={<FileDown size={16} />} onClick={()=>void printing.print('EXPORT_REQUESTED')}>Exportar PDF</Button>
    {layout !== 'hospital' && !readOnly && canSend && history?.isLatest && ['SIGNED','RESIGNED','REVALIDATED'].includes(history.workflowState) && !document.sentAt && document.originUnitName && (
      <Button onClick={() => setConfirm(true)} leftIcon={<Send size={16} />}>
        Enviar ao hospital
      </Button>
    )}
  </>
  const lifecycle = !readOnly && (
    <ReportLifecyclePanel document={document} layout={layout} onRevisionStarted={onRevisionStarted} onHistory={canSend ? setHistory : undefined} />
  )
  const printStatus = <>
    {imageStatus === 'loading' && <p className="report-editor-chrome p-4 text-sm" role="status">Carregando o laudo para impressão…</p>}
    {imageStatus === 'error' && <p role="alert" className="report-editor-chrome p-4 text-sm text-destructive">
      Uma imagem do laudo não carregou. Atualize a página antes de imprimir ou exportar o PDF.
    </p>}
    {printing.error&&<p role="alert" className="report-editor-chrome p-4 text-sm text-destructive">{printing.error}</p>}
    <p className="report-print-denied">Use os botões Imprimir ou Exportar PDF do sistema para registrar esta ação no histórico.</p>
  </>
  const delivery = layout === 'hospital' ? <HospitalDelivery document={document} /> : (
    <div role="status" className={inEditor
      ? 'report-delivery-status'
      : 'report-editor-chrome mx-auto max-w-[850px] px-4 py-4 text-sm text-foreground'}
    >
      {!readOnly && (document.sentAt ? (
        <p className="flex items-start gap-2">
          {inEditor && <CircleCheck size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />}
          <span>Disponibilizado ao hospital em {new Date(document.sentAt).toLocaleString('pt-BR')}.</span>
        </p>
      ) : document.originUnitName
        ? `Pronto para envio ao hospital ${document.originUnitName}.`
        : 'Este exame não possui hospital de origem vinculado.')}
      <p className="mt-1 text-xs text-muted-foreground">
        Versão finalizada pelo médico. Assinatura digital por certificado não aplicada.
      </p>
      {document.revisionReason && <p className="mt-2 text-sm">Motivo da correção: {document.revisionReason}</p>}
    </div>
  )
  const paper = (
    <article className="report-document completed-report mx-auto min-h-[1120px] w-full max-w-[850px] bg-card px-6 py-10 shadow-sm sm:px-16 sm:py-14">
      <p className="mb-6 whitespace-pre-line text-center font-semibold">
        {document.presentation.headerText}
      </p>
      <div className="mb-8 border-b border-border pb-5 text-sm">
        <h2 className="text-xl font-bold">{document.exam.patientName}</h2>
        <p className="mt-2">
          {document.exam.modality} · {document.exam.studyDescription}
        </p>
        <p>Hospital: {document.originUnitName ?? document.exam.unit}</p>
        <p>Exame: {new Date(document.exam.performedAt).toLocaleString('pt-BR')}</p>
      </div>
      <EditorContent editor={editor} />
      <DocumentSignatureBlock name={document.physician.name} crm={document.physician.crm}
        image={document.signature} onImageReady={setLoadedSignatureId}>
        <p className="mt-2 text-xs text-muted-foreground">
          Finalizado em {new Date(document.finalizedAt).toLocaleString('pt-BR')} · Versão{' '}
          {document.version}
        </p>
      </DocumentSignatureBlock>
      <p className="mt-8 whitespace-pre-line text-center text-xs text-muted-foreground">
        {document.presentation.footerText}
      </p>
    </article>
  )
  if (layout === 'hospital') {
    return (
      <section className="completed-report-page hospital-report" aria-label="Laudo recebido">
        <div className="hospital-report-workspace">
          <aside aria-label="Ações do laudo" className="report-editor-chrome report-sidebar">
            <div className="report-actions border bg-card shadow-sm">
              <Button variant="outline" onClick={onBack} leftIcon={<ArrowLeft size={16} />}>Voltar</Button>
              {printActions}
              {lifecycle}
            </div>
          </aside>
          <div className="min-w-0 wrap-anywhere">
            {delivery}
            {printStatus}
            {paper}
          </div>
        </div>
      </section>
    )
  }
  return (
    <main className={`completed-report-page min-h-screen pb-10 ${inEditor ? 'report-completed-workspace bg-muted' : 'bg-background'}`}>
      {inEditor ? (
        <ReportWorkspaceHeader exam={{ ...document.exam, originUnitName: document.originUnitName }} onBack={onBack} />
      ) : <header className="report-editor-chrome flex flex-wrap items-center justify-between gap-3 bg-card px-6 py-4 text-white">
        <Button variant="ghost" className="text-white hover:text-white" onClick={onBack}>
          ← Voltar
        </Button>
        <h1 className="font-bold">
          {readOnly ? 'Laudo anterior · Somente consulta' : document.version>1?'Laudo reassinado':'Laudo assinado'}{document.sentAt?' · Enviado ao hospital':''}
        </h1>
        <div className="flex flex-wrap gap-2">
          {printActions}
        </div>
      </header>}
      {printStatus}
      {inEditor ? (
        <ReportWorkspace exam={document.exam} actions={<>{printActions}{delivery}</>} afterActions={lifecycle}>
          {paper}
        </ReportWorkspace>
      ) : <>{lifecycle}{delivery}{paper}</>}
      {confirm && (
        <SendReportModal
          exam={{
            id: document.examId,
            patientName: document.exam.patientName,
            studyDescription: document.exam.studyDescription,
            reportCompletionId: document.id,
          }}
          destination={document.originUnitName}
          physician={document.physician}
          onClose={() => setConfirm(false)}
          onDone={sentAt => { onSent?.(sentAt); setConfirm(false) }}
        />
      )}
    </main>
  )
}
