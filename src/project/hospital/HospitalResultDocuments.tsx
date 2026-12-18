import { FileText, Paperclip, Pill, Printer } from 'lucide-react'
import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '../components/ui/Button'
import { ReadOnlyPrescription } from '../features/prescriptions/ReadOnlyPrescription'
import type { ExamPrescription } from '../features/prescriptions/prescription.types'
import { CompletedReportView } from '../features/reports/CompletedReportView'
import type { HospitalResultAttachment, HospitalResultDocument } from '../features/reports/completed-report'
import { useAuditedReportPrint } from '../features/reports/use-audited-report-print'
import { HospitalAttachmentButton } from './HospitalAttachmentButton'

type ResultProps = { document: HospitalResultDocument; onBack: () => void }

export function HospitalResultDocuments({ document, onBack }: ResultProps) {
  const { prescription, attachments = [] } = document
  const report = <CompletedReportView layout="hospital" document={document} onBack={onBack} />
  if (!prescription && !attachments.length) return report
  return (
    <Tabs defaultValue="report" className="min-h-screen gap-0 bg-background">
      <div className="report-editor-chrome border-b bg-card px-4 py-3 sm:px-6">
        <TabsList aria-label="Documentos recebidos" className="max-w-full flex-wrap group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="report" className="px-3 py-1.5"><FileText /> Laudo</TabsTrigger>
          {prescription && (
            <TabsTrigger value="prescription" className="px-3 py-1.5"><Pill /> Prescrição Médica</TabsTrigger>
          )}
          {attachments.length > 0 && (
            <TabsTrigger value="attachments" className="px-3 py-1.5"><Paperclip /> Anexos ({attachments.length})</TabsTrigger>
          )}
        </TabsList>
      </div>
      <TabsContent value="report">{report}</TabsContent>
      {prescription && (
        <TabsContent value="prescription">
          <DeliveredPrescription resultId={document.id} prescription={prescription} onBack={onBack} />
        </TabsContent>
      )}
      {attachments.length > 0 && (
        <TabsContent value="attachments">
          <main className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
            <Button variant="ghost" onClick={onBack}>← Voltar aos laudos recebidos</Button>
            <div>
              <h1 className="text-lg font-bold">Anexos do médico</h1>
              <p className="text-sm text-muted-foreground">{document.exam.patientName} · {document.exam.studyDescription}</p>
            </div>
            <DeliveredAttachments resultId={document.id} files={attachments} />
          </main>
        </TabsContent>
      )}
    </Tabs>
  )
}

function DeliveredPrescription({ resultId, prescription, onBack }: {
  resultId: string; prescription: ExamPrescription; onBack: () => void
}) {
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const image = prescription.signature?.image
  const signatureReady = !image || loadedId === image.id
  const printing = useAuditedReportPrint(resultId, signatureReady, 'PRESCRIPTION')
  return (
    <main className="completed-report-page mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <header className="report-editor-chrome flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}>← Voltar aos laudos recebidos</Button>
        <Button variant="outline" disabled={!signatureReady || printing.busy} onClick={() => void printing.print()} leftIcon={<Printer size={16} />}>
          Imprimir prescrição
        </Button>
      </header>
      {printing.error && <p role="alert" className="text-sm text-destructive">{printing.error}</p>}
      <p className="report-print-denied">Use o botão Imprimir prescrição para registrar a impressão no histórico.</p>
      <ReadOnlyPrescription value={prescription} title="Prescrição Médica" onImageReady={setLoadedId} />
    </main>
  )
}

export function DeliveredAttachments({ resultId, files }: { resultId: string; files: HospitalResultAttachment[] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <ul aria-label="Anexos do médico" className="divide-y rounded-xl border bg-card">
        {files.map(file => (
          <li key={file.id} className="flex flex-wrap items-center gap-3 p-4">
            <Paperclip size={18} className="shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">{Math.ceil(file.sizeBytes / 1024).toLocaleString('pt-BR')} KB</p>
            </div>
            <HospitalAttachmentButton resultId={resultId} file={file} busy={busy} onError={setError}
              onBusy={value => { setBusy(value); if (value) setError('') }} />
          </li>
        ))}
      </ul>
    </>
  )
}
