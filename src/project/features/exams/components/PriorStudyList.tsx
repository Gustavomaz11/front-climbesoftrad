import { useState } from 'react'
import { Building2, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '../../../components/ui/Button'
import { downloadStudy, studyDownloadError } from '../../dicom/download-study'
import type { PriorStudy, PriorStudyHistory } from '../prior-studies-api'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const birth = (date: string) => date.split('-').reverse().join('/')

interface Props {
  history: PriorStudyHistory
  busy: boolean
  setBusy: (busy: boolean) => void
}

export function PriorStudyList({ history, busy, setBusy }: Props) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<{ id: string; message: string } | null>(null)
  const { current, items } = history

  const download = async (id: string) => {
    setBusy(true)
    setPendingId(id)
    setError(null)
    try {
      await downloadStudy(id)
    } catch (failure) {
      setError({ id, message: studyDownloadError(failure) })
    } finally {
      setBusy(false)
      setPendingId(null)
    }
  }

  return <section aria-label="Estudos anteriores da Central" className="space-y-4">
    <div className="rounded-lg border bg-muted/40 px-4 py-3">
      <h2 className="text-sm font-semibold text-foreground">{current.patientName}</h2>
      <p className="mt-1 text-xs text-muted-foreground">Nascimento {birth(current.birthDate)} · {current.unit}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        A acurácia indica quantos dados coincidem entre nome completo, data de nascimento e unidade.
      </p>
    </div>
    {!items.length && <p className="text-sm text-muted-foreground">Nenhum DICOM anterior disponível com o mesmo nome completo e data de nascimento.</p>}
    {[true, false].map(sameUnit => {
      const studies = items.filter(item => item.sameUnit === sameUnit)
      if (!studies.length) return null
      return <div key={String(sameUnit)} className="space-y-2">
        <h3 className="text-sm font-semibold">{sameUnit ? 'Mesma unidade' : 'Outras unidades'} ({studies.length})</h3>
        {studies.map(item => <StudyCard key={item.id} item={item} busy={busy} pending={pendingId === item.id}
          error={error?.id === item.id ? error.message : undefined} onDownload={() => void download(item.id)} />)}
      </div>
    })}
  </section>
}

interface CardProps {
  item: PriorStudy
  busy: boolean
  pending: boolean
  error?: string
  onDownload: () => void
}

function StudyCard({ item, busy, pending, error, onDownload }: CardProps) {
  return <article className="space-y-3 rounded-xl border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <time className="font-semibold" dateTime={item.performedAt}>{dateTime.format(new Date(item.performedAt))}</time>
        <span className="rounded bg-muted px-2 py-0.5 font-semibold">{item.modality}</span>
      </div>
      <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', item.sameUnit
        ? 'bg-green-500/15 text-green-800 dark:text-green-300'
        : 'bg-yellow-400/15 text-yellow-800 dark:text-yellow-300')}>
        Acurácia · {item.sameUnit ? '3 de 3' : '2 de 3'}
      </span>
    </div>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56 space-y-1 wrap-break-word">
        <h4 className="text-sm font-semibold">{item.studyDescription}</h4>
        <p className="text-xs text-muted-foreground">{item.patientName} · {birth(item.birthDate)}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Building2 className="size-3.5 shrink-0" />{item.unit}</p>
      </div>
      <Button variant="outline" size="sm" disabled={busy} loading={pending} onClick={onDownload}
        leftIcon={<Download className="size-4" />}>Baixar DICOM</Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </article>
}
