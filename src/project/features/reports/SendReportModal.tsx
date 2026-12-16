import { useEffect, useState } from 'react'
import { FileText, Paperclip, Pill } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import type { Exam } from '../exams/exam.types'
import { getDeliveryPreview, sendReport, reportCompletionError, type CompletedReport, type DeliveryPreview } from './completed-report'

export function DeliveryContents({ preview }: { preview: DeliveryPreview }) {
  return (
    <div className="mt-4 space-y-3 text-sm" role="status">
      <div className="rounded-lg border bg-muted/40 p-4">
        <h3 className="font-semibold">Documentos que o hospital receberá</h3>
        <ul className="mt-3 space-y-2">
          <li className="flex items-center gap-2"><FileText size={16} /> Laudo assinado</li>
          {preview.hasPrescription && (
            <li className="flex items-center gap-2"><Pill size={16} /> Prescrição Médica assinada</li>
          )}
          {preview.attachmentCount > 0 && (
            <li className="flex items-center gap-2">
              <Paperclip size={16} /> {preview.attachmentCount === 1 ? '1 anexo do médico' : `${preview.attachmentCount} anexos do médico`}
            </li>
          )}
        </ul>
      </div>
      {preview.unsignedPrescription && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300">
          A prescrição está sem assinatura em imagem e ficará fora deste envio.
        </p>
      )}
    </div>
  )
}

export const SendReportModal = ({
  exam,
  destination,
  physician,
  onClose,
  onDone,
}: {
  exam: Pick<Exam, 'id' | 'patientName' | 'studyDescription' | 'reportCompletionId'>
  destination?: string | null
  physician?: CompletedReport['physician']
  onClose: () => void
  onDone: (sentAt: string) => void
}) => {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [preview, setPreview] = useState<DeliveryPreview | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void getDeliveryPreview(exam.id)
      .then(value => { if (active) setPreview(value) })
      .catch(() => { if (active) setLoadFailed(true) })
    return () => { active = false }
  }, [exam.id, attempt])
  const send = async () => {
    if (!exam.reportCompletionId || !preview || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await sendReport(exam.id, exam.reportCompletionId)
      onDone(result.sentAt)
    } catch (failure) {
      setError(reportCompletionError(failure))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      title="Enviar laudo ao hospital"
      description={`O resultado ficará disponível para ${destination || 'o hospital de origem do exame'}.`}
      onClose={onClose}
      dismissible={!busy}
    >
      <p className="mt-4 text-sm">
        <strong>{exam.patientName}</strong> · {exam.studyDescription}
      </p>
      {physician && <p className="mt-2 text-sm text-muted-foreground">
        Laudo finalizado por {physician.name}, CRM {physician.crm}.
      </p>}
      {preview ? <DeliveryContents preview={preview} /> : loadFailed ? (
        <div className="mt-4 space-y-2">
          <p role="alert" className="text-sm text-destructive">Não foi possível conferir os documentos deste envio.</p>
          <Button variant="outline" size="sm" onClick={() => { setLoadFailed(false); setAttempt(value => value + 1) }}>
            Tentar novamente
          </Button>
        </div>
      ) : <p role="status" className="mt-4 text-sm">Conferindo documentos…</p>}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={busy || !preview || !exam.reportCompletionId} onClick={() => void send()}>
          {busy ? 'Enviando…' : 'Confirmar envio'}
        </Button>
      </div>
    </Modal>
  )
}
