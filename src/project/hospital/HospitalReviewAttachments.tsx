import { FileText, Paperclip, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '../components/ui/Button'
import { HttpResponseError } from '../features/auth/auth-http-client'
import { HospitalAttachmentButton } from './HospitalAttachmentButton'
import { addHospitalAttachment, hospitalAttachmentMaxBytes, removeHospitalAttachment, type HospitalAttachment, type HospitalAttachmentState } from './hospital-api'

const sizeLabel = (bytes: number) => bytes < 1024 ? `${bytes} B`
  : bytes < 1024 * 1024 ? `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`
    : `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`

function attachmentError(error: unknown) {
  if (error instanceof HttpResponseError) {
    if (error.status === 413) return 'O limite é de 10 MB por arquivo.'
    if (error.status === 409) return 'O estudo foi atualizado. Reabra a conferência para ver a versão atual.'
    if (error.status === 403) return 'Seu acesso não permite esta operação.'
  }
  return 'Não foi possível concluir. Verifique a conexão e tente novamente.'
}

interface Props {
  intakeId: string
  state: HospitalAttachmentState
  readOnly: boolean
  busy: boolean
  onBusy: (busy: boolean) => void
  onChange: (state: HospitalAttachmentState) => void
}

export function HospitalReviewAttachments({ intakeId, state, readOnly, busy, onBusy, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [progress, setProgress] = useState('')
  const upload = async (files: File[]) => {
    if (busy || readOnly || !files.length) return
    onBusy(true)
    setProblems([])
    let version = state.version
    const messages: string[] = []
    try {
      for (const [index, file] of files.entries()) {
        if (file.size > hospitalAttachmentMaxBytes) {
          messages.push(`${file.name} excede o limite de 10 MB.`)
          continue
        }
        setProgress(`Salvando arquivo ${index + 1} de ${files.length}…`)
        try {
          const next = await addHospitalAttachment(intakeId, file, version)
          onChange(next)
          version = next.version
        } catch (error) {
          messages.push(`${file.name} — ${attachmentError(error)}`)
          const remaining = files.length - index - 1
          if (remaining > 0) messages.push(remaining === 1
            ? 'Resta um arquivo da seleção para anexar.'
            : `Restam ${remaining} arquivos da seleção para anexar.`)
          break
        }
      }
    } finally {
      setProgress('')
      setProblems(messages)
      onBusy(false)
    }
  }
  const remove = async (file: HospitalAttachment) => {
    if (busy) return
    onBusy(true)
    setProblems([])
    try {
      onChange(await removeHospitalAttachment(intakeId, file.id, state.version))
    } catch (error) { setProblems([attachmentError(error)]) }
    finally { onBusy(false) }
  }
  return <section aria-label="Anexos do exame" className="space-y-3 rounded-xl border border-border p-4">
    <h3 className="font-bold text-foreground">Anexos do exame{!readOnly && ' (opcional)'}</h3>
    {!readOnly && <>
      <p className="text-sm text-muted-foreground">Inclua documentos do paciente, exames anteriores, prescrições anteriores ou outros arquivos que acompanhem o exame.</p>
      <input ref={input} type="file" multiple hidden aria-label="Selecionar anexos" onChange={event => {
        const files = Array.from(event.currentTarget.files ?? [])
        event.currentTarget.value = ''
        void upload(files)
      }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true) }}
        onDragLeave={() => setDragging(false)} onDrop={event => {
          event.preventDefault()
          setDragging(false)
          void upload(Array.from(event.dataTransfer.files))
        }}
        className={`flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${dragging ? 'border-primary bg-muted' : 'border-border bg-muted/40 hover:border-primary/60 hover:bg-muted'}`}>
        <Upload size={22} className="text-muted-foreground" aria-hidden="true" />
        <span className="font-semibold">Selecionar ou arrastar anexos</span>
        <span className="text-sm text-muted-foreground">Qualquer formato · Até 10 MB por arquivo</span>
      </button>
    </>}
    {progress && <p role="status" className="text-sm">{progress}</p>}
    {problems.length > 0 && <ul role="alert" className="space-y-1 break-words rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
      {problems.map((message, index) => <li key={index}>{message}</li>)}</ul>}
    {state.attachments.length ? <ul aria-label="Arquivos anexados" className="divide-y rounded-xl border">
      {state.attachments.map(file => <li key={file.id} className="flex flex-wrap items-center gap-3 p-3">
        <FileText size={18} aria-hidden="true" className="shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1"><p className="break-words font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground">{sizeLabel(file.sizeBytes)} · {file.sent ? 'Enviado ao ClimbeSoftRad' : 'No rascunho para envio'}</p></div>
        <HospitalAttachmentButton intakeId={intakeId} file={file} busy={busy} onBusy={onBusy} onError={message => setProblems([message])} />
        {!readOnly && !file.sent && <Button variant="ghost" size="icon" aria-label={`Remover ${file.name}`} disabled={busy} onClick={() => void remove(file)}><Trash2 size={15} /></Button>}
      </li>)}</ul> : <p className="flex items-center gap-2 text-sm text-muted-foreground"><Paperclip size={16} /> Nenhum arquivo anexado.</p>}
  </section>
}
