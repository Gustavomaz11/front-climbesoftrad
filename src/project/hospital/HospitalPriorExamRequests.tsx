import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Modal } from '../components/ui/Modal'
import { hospitalAttachmentMaxBytes, listPriorExamRequests, sendPriorExamFile, type HospitalAttachment, type HospitalIntake, type PriorExamRequest } from './hospital-api'
import { HospitalAttachmentButton } from './HospitalAttachmentButton'
import { HttpResponseError } from '../features/auth/auth-http-client'

export function HospitalPriorExamRequests({ request, patient, exam, canSubmit, onClose }: {
  request: NonNullable<HospitalIntake['priorExamRequest']>; patient: string; exam: string; canSubmit: boolean
  onClose: () => void
}) {
  const [items, setItems] = useState<PriorExamRequest[] | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    void listPriorExamRequests(request.intakeId)
      .then(result => { if (active) { setItems(result); setError(false) } })
      .catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [request.intakeId, request.requestedAt])

  return <Modal open title="Solicitação de exames anteriores" description={patient + ' · ' + exam} dismissible={!busy} onClose={onClose}>
      {error ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar a observação. Feche e abra a solicitação para tentar novamente.</p>
        : !items ? <p role="status" className="text-sm">Carregando solicitação…</p>
        : <ul className="divide-y space-y-4">{items.map(item => <li key={item.id} className="space-y-1 pt-3 first:pt-0">
          <div className="flex flex-wrap justify-between gap-2">
            <p className="text-sm font-semibold">{item.physicianName}</p>
            {item.files.length
              ? <span role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Enviado ao ClimbeSoftRad</span>
              : <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Aguardando envio</span>}
          </div>
          <time className="text-xs text-muted-foreground" dateTime={item.requestedAt}>
            {new Date(item.requestedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
          </time>
          <p className="whitespace-pre-wrap break-words text-sm">{item.observation || 'Solicitação sem observação adicional.'}</p>
          <PriorExamFiles intakeId={request.intakeId} request={item} canSubmit={canSubmit} busy={busy} onBusy={setBusy}
            onSent={file => setItems(current => current?.map(row => row.id !== item.id ? row :
              { ...row, files: [...(row.files ?? []).filter(existing => existing.id !== file.id), file] }) ?? null)} />
        </li>)}</ul>}
    </Modal>
}

function PriorExamFiles({ intakeId, request, canSubmit, busy, onBusy, onSent }: {
  intakeId: string; request: PriorExamRequest; canSubmit: boolean; busy: boolean
  onBusy: (value: boolean) => void; onSent: (file: HospitalAttachment) => void
}) {
  const [selected, setSelected] = useState<File[]>([])
  const [message, setMessage] = useState('')
  const submit = async () => {
    onBusy(true)
    setMessage('')
    try {
      for (const file of selected) {
        if (file.size > hospitalAttachmentMaxBytes) { setMessage(`${file.name} excede o limite de 10 MB por arquivo.`); break }
        onSent(await sendPriorExamFile(intakeId, request.id, file))
        setSelected(files => files.filter(item => item !== file))
      }
    } catch (failure) {
      setMessage(failure instanceof HttpResponseError && failure.status === 409
        ? 'O exame já foi encerrado ou está indisponível para receber este arquivo.'
        : 'Não foi possível enviar o arquivo. Tente novamente.')
    } finally { onBusy(false) }
  }
  return <div className="space-y-2 pt-2">
    {!!request.files?.length && <ul aria-label="Exames anteriores enviados" className="space-y-1">
      {request.files.map(file => <li key={file.id} className="flex items-center justify-between gap-2 text-sm">
        <span className="break-all">{file.name} · Enviado</span>
        <HospitalAttachmentButton intakeId={intakeId} file={file} busy={busy} onBusy={onBusy} onError={setMessage} />
      </li>)}</ul>}
    {canSubmit && <div className="space-y-2 rounded-lg border p-3 text-sm">
      <label className="block font-medium">Anexar exames anteriores para consulta
        <input type="file" multiple disabled={busy} className="mt-2 block w-full text-sm"
          onChange={event => { setSelected(Array.from(event.target.files ?? [])); event.target.value = ''; setMessage('') }} />
      </label>
      <p className="text-xs text-muted-foreground">Até 10 MB por arquivo. Os arquivos ficarão em Exames Anteriores no ClimbeSoftRad.</p>
      {selected.length > 0 && <p className="break-all">{selected.map(file => file.name).join(', ')}</p>}
      <Button size="sm" disabled={busy || !selected.length} onClick={() => void submit()}>Enviar exames anteriores</Button>
    </div>}
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
  </div>
}
