import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, CloudUpload } from 'lucide-react'
import { NativeSelect } from '@/components/ui/native-select'
import { Button } from '../../../components/ui/Button'
import { hospitalDelivery } from '../../../hospital/hospital-delivery'
import { useAuthentication } from '../../auth/auth-context'
import { sendResumableFile } from '../../uploads/resumable-upload'
import { cancelUpload } from '../../uploads/upload-api'
import { getUploadLimits } from '../../uploads/upload-limits'
import { useDicomSelection } from '../use-dicom-selection'
import { DicomDropzone } from './DicomDropzone'

export function DicomImportForm({ onDone, hospitalIntake = false }: { onDone: () => void; hospitalIntake?: boolean }) {
  const { user } = useAuthentication()
  const units = user?.companies.find(company => company.id === user.activeCompany?.id)
    ?.units.filter(unit => unit.active && user.activeCompany?.unitIds.includes(unit.id)) ?? []
  const [unitId, setUnitId] = useState(user?.activeCompany?.selectedUnitId ?? units[0]?.id ?? '')
  const [limit, setLimit] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const { selection, reading, error: selectionError, choose, clear } = useDicomSelection(hospitalIntake, units.map(unit => unit.id), limit)
  const controller = useRef<AbortController | null>(null)
  const session = useRef<string | null>(null)
  const delivery = useRef<Awaited<ReturnType<typeof hospitalDelivery>> | null>(null)
  const destination = selection?.batch?.unitId ?? unitId
  const count = selection?.files.length ?? 0
  const [limitError, setLimitError] = useState(false)

  useEffect(() => {
    let active = true
    void getUploadLimits().then(value => {
      if (active) setLimit(value.dicomMaxBytes)
    }).catch(() => { if (active) setLimitError(true) })
    return () => {
      active = false
      controller.current?.abort()
    }
  }, [])

  function resetUpload() {
    delivery.current = null
    session.current = null
    setProgress(0)
    setError('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (reading || controller.current || !user || !limit || !selection || !count) return
    if (!units.some(unit => unit.id === destination)) {
      setError('Selecione uma unidade de destino à qual você tenha acesso.')
      return
    }
    if (selection.files.some(file => !file.size || file.size > limit)) {
      setError('Um arquivo DICOM está vazio ou excede o limite por arquivo.')
      return
    }
    const upload = new AbortController()
    controller.current = upload
    setBusy(true)
    setError('')
    setProgress(0)
    try {
      if (hospitalIntake && !delivery.current) {
        delivery.current = selection.batch?.plan ?? await hospitalDelivery(destination, user.id, selection.files, selection.archiveChecksums)
      }
      const plan = delivery.current
      for (const [index, file] of selection.files.entries()) {
        upload.signal.throwIfAborted()
        session.current = null
        await sendResumableFile(file, {
          kind: 'DICOM', unitId: destination, hospitalIntake,
          ...(plan && { deliveryId: plan.id, deliveryFileId: plan.items[index], deliveryTotal: count }),
        }, {
          signal: upload.signal,
          onSession: id => { session.current = id },
          onProgress: value => setProgress((index * 100 + value) / count),
        })
      }
      clear()
      resetUpload()
      onDone()
    } catch {
      setError('Envio interrompido. Confirme novamente para retomar os arquivos desta seleção.')
    } finally {
      session.current = null
      controller.current = null
      setBusy(false)
    }
  }

  return (
    <form id="upload-exames" tabIndex={-1} onSubmit={submit} aria-label="Upload de exames" className="min-w-0 scroll-mt-20 space-y-4 rounded-xl border bg-card p-4 text-card-foreground shadow-xs sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-lg font-semibold tracking-tight">Upload de exames</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {hospitalIntake ? 'Adicione os exames para conferência antes do envio à central.' : 'Os metadados DICOM identificam o estudo para importação.'}
          </p>
        </div>
        <label className="w-full text-xs font-semibold sm:w-72">
          Unidade de destino
          <NativeSelect value={destination} required disabled={busy || Boolean(reading) || Boolean(selection?.batch)}
            onChange={event => { setUnitId(event.target.value); resetUpload() }} className="mt-1 font-normal">
            <option value="">Selecione a unidade</option>
            {units.map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </NativeSelect>
        </label>
      </div>
      <DicomDropzone hospitalIntake={hospitalIntake} disabled={busy || Boolean(reading)} reading={reading}
        onFiles={files => { resetUpload(); void choose(files) }} />
      {Boolean(reading || selection) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
          <div role="status" className="min-w-0 text-sm">
            {reading || (selection && <>
              <p className="flex items-center gap-2 font-medium"><CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-teal-700 dark:text-teal-400" />
                {count === 1 ? '1 arquivo DICOM selecionado' : count + ' arquivos DICOM selecionados'}
              </p>
              {selection.zipCount > 0 && <p className="mt-1 text-xs text-muted-foreground">
                {selection.zipCount === 1 ? '1 ZIP descompactado' : selection.zipCount + ' ZIPs descompactados'}
                {selection.ignored > 0 && ' · ' + selection.ignored + (selection.ignored === 1 ? ' item auxiliar ignorado' : ' itens auxiliares ignorados')}
              </p>}
              {selection.batch && <p className="mt-1 text-xs text-muted-foreground">Unidade definida pelo lote do Router.</p>}
            </>)}
          </div>
          {!busy && <Button size="sm" variant="ghost" onClick={() => { clear(); resetUpload() }}>{reading ? 'Cancelar leitura' : 'Limpar seleção'}</Button>}
        </div>
      )}
      {selection && <details className="text-sm">
        <summary className="cursor-pointer font-medium">Prévia dos arquivos ({selection.preview.length} de {count})</summary>
        <ul className="mt-2 space-y-1.5">
          {selection.preview.map((item, index) => <li key={index} className="rounded-md border px-3 py-2 text-xs">
            <p className="break-all font-medium">{item.name}</p>
            <p className="mt-0.5 break-words text-muted-foreground">{item.patient ? item.patient + ' · Estudo ' + item.study : 'Prévia indisponível. O servidor validará o arquivo.'}</p>
          </li>)}
        </ul>
      </details>}
      {(busy || progress > 0) && <progress max={100} value={progress} className="w-full" aria-label="Progresso da importação DICOM" />}
      {(selectionError || error || limitError) && <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">
        {selectionError || error || 'Não foi possível consultar o limite de upload. Atualize a página para tentar novamente.'}
      </p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{limit ? 'Até ' + Math.round(limit / 1024 ** 2) + ' MB por arquivo DICOM.' : ''}</p>
        <div className="flex flex-wrap gap-2">
          {busy && <>
            <Button variant="outline" onClick={() => controller.current?.abort()}>Pausar</Button>
            <Button variant="ghost" onClick={() => {
              controller.current?.abort()
              if (session.current) void cancelUpload(session.current).catch(() => setError('Não foi possível cancelar o envio atual.'))
            }}>Cancelar envio atual</Button>
          </>}
          <Button type="submit" disabled={busy || Boolean(reading) || !count || !destination || !limit} leftIcon={<CloudUpload aria-hidden="true" className="size-4" />}>
            {busy ? 'Importando…' : selection?.batch ? 'Confirmar envio do lote' : hospitalIntake ? 'Adicionar à preparação' : 'Confirmar importação'}
          </Button>
        </div>
      </div>
    </form>
  )
}
