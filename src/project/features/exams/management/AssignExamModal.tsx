import { useState } from 'react'
import { Search, UserRoundCheck } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { HttpResponseError } from '../../auth/auth-http-client'
import type { Exam } from '../exam.types'
import { assignExam, type QueueCount, type QueuePhysician } from './exam-queue-api'

interface Props {
  exam: Exam
  doctors: QueuePhysician[]
  counts: QueueCount[]
  onClose: () => void
  onDone: (doctor: QueuePhysician) => void
  onRefresh: () => void
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export const AssignExamModal = ({ exam, doctors, counts, onClose, onDone, onRefresh }: Props) => {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const eligible = doctors.filter(doctor => doctor.unitIds.includes(exam.unitId))
  const matching = eligible.filter(doctor => normalize(doctor.name + ' ' + doctor.crm).includes(normalize(search)))
  const chosen = matching.find(doctor => doctor.userId === selected)
  const totals = new Map(counts.map(row => [row.userId, row.total]))

  const submit = async () => {
    if (!chosen || busy || conflict) return
    setBusy(true)
    setError('')
    try {
      await assignExam(exam, chosen.userId)
      onDone(chosen)
    } catch (failure) {
      const status = failure instanceof HttpResponseError ? failure.status : 0
      setConflict(status === 409 || status === 403)
      setError(status === 409 ? 'O exame mudou ou já foi atribuído. Feche esta janela e confira a fila atualizada.'
        : status === 404 ? 'O exame ou o médico não está mais disponível para esta unidade.'
        : status === 403 ? 'Seu acesso não permite atribuir este exame.'
        : 'Não foi possível confirmar a atribuição. Confira a fila e tente de novo.')
      onRefresh()
    } finally {
      setBusy(false)
    }
  }

  return <Modal open title="Atribuir exame" description={exam.patientName} dismissible={!busy} onClose={onClose}
    footer={<>
      <Button variant="outline" disabled={busy} onClick={onClose}>{conflict ? 'Fechar' : 'Cancelar'}</Button>
      <Button leftIcon={<UserRoundCheck size={16} />} disabled={!chosen || conflict} loading={busy}
        loadingText="Atribuindo…" onClick={() => void submit()}>Confirmar atribuição</Button>
    </>}>
    <div className="space-y-4">
      <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <p className="font-medium">{exam.modality} · {exam.studyDescription}</p>
        <p className="mt-1 text-xs text-muted-foreground">{exam.unit} · {new Date(exam.performedAt).toLocaleDateString('pt-BR')}</p>
      </div>
      <div className="relative">
        <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
        <Input className="pl-9" aria-label="Buscar médico por nome ou CRM" placeholder="Buscar médico por nome ou CRM"
          value={search} disabled={busy} onChange={event => { setSearch(event.target.value); setSelected('') }} />
      </div>
      <fieldset disabled={busy || conflict}>
        <legend className="mb-2 text-xs font-medium text-muted-foreground">Médicos da unidade · Exames na fila</legend>
        <div className="max-h-[35vh] space-y-1.5 overflow-y-auto">
          {matching.map(doctor => <label key={doctor.userId} className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border p-3 hover:bg-muted/50',
            selected === doctor.userId && 'border-blue-500 bg-blue-500/10')}>
            <input type="radio" name="physician" checked={selected === doctor.userId} value={doctor.userId}
              onChange={() => setSelected(doctor.userId)} className="size-4 shrink-0 accent-blue-600" />
            <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{doctor.name}
              <span className="mt-0.5 block text-xs text-muted-foreground">CRM {doctor.crm}</span>
            </span>
            <span className="rounded-md bg-muted px-2 py-1 text-xs tabular-nums">{totals.get(doctor.userId) ?? 0}</span>
          </label>)}
          {!matching.length && <p className="py-4 text-sm">{eligible.length ? 'Nenhum médico encontrado.'
            : 'Nenhum médico com acesso para laudar nesta unidade.'}</p>}
        </div>
      </fieldset>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    </div>
  </Modal>
}
