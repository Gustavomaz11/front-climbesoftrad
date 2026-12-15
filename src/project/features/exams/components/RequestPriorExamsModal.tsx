import { useState, type FormEvent } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { HttpResponseError } from '../../auth/auth-http-client'
import type { Exam } from '../exam.types'
import { requestPriorExams } from '../exams-api'

export function RequestPriorExamsModal({ exam, onClose, onDone }: {
  exam: Exam; onClose: () => void; onDone: () => void
}) {
  const [requestId] = useState(() => crypto.randomUUID())
  const [observation, setObservation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await requestPriorExams(exam.id, requestId, observation.trim())
      onDone()
    } catch (failure) {
      setError(failure instanceof HttpResponseError && [403, 404, 409].includes(failure.status)
        ? 'A solicitação está indisponível para este exame. Atualize a fila e confira seu acesso.'
        : 'Não foi possível enviar a solicitação. Tente novamente.')
    } finally { setBusy(false) }
  }

  return <Modal open title="Solicitar Exames Anteriores" description="O hospital de origem verá a solicitação na fila deste exame."
    onClose={onClose} dismissible={!busy}>
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm"><strong>{exam.patientName}</strong> · {exam.studyDescription}</p>
      <label className="block text-sm font-medium">Observação para o hospital (opcional)
        <Textarea value={observation} onChange={event => setObservation(event.target.value)} maxLength={1000}
          disabled={busy} rows={4} placeholder="Indique quais exames anteriores deseja consultar." className="mt-2" />
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar solicitação'}</Button>
      </div>
    </form>
  </Modal>
}
