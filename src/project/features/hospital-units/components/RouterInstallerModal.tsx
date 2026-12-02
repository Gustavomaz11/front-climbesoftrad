import { useEffect, useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { getRouterInstallerAvailability } from '../hospital-units-api'
import type { HospitalUnit } from '../hospital-unit.types'
import { useRouterInstallerDownload } from '../useRouterInstallerDownload'

type Unit = Pick<HospitalUnit, 'id' | 'name'>
type Status = 'checking' | 'ready' | 'unavailable' | 'error'

interface Props {
  units: Unit[]
  justCreated?: boolean
  completeUnitId?: string
  onClose: () => void
}

export function RouterInstallerModal({ units, justCreated, completeUnitId, onClose }: Props) {
  const [selection, setSelection] = useState(completeUnitId ?? units[0]?.id ?? '')
  const selected = units.find(unit => unit.id === (completeUnitId ?? selection))
  return (
    <Modal open title={justCreated ? 'Unidade cadastrada' : 'Router de exames'} onClose={onClose}>
      {!completeUnitId && units.length > 1 && <label className="mb-3 block text-sm">
        Unidade do hospital
        <select className="mt-1 block w-full rounded border bg-background p-2" value={selection} onChange={e => setSelection(e.target.value)}>
          {units.map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
        </select>
      </label>}
      {selected ? <InstallerForUnit key={selected.id} unit={selected} /> : <Alert variant="warning">Escolha uma unidade ativa à qual você tenha acesso na Gestão.</Alert>}
    </Modal>
  )
}

function InstallerForUnit({ unit }: { unit: Unit }) {
  const [status, setStatus] = useState<Status>('checking')
  const [review, setReview] = useState(false)
  const [revision, setRevision] = useState(0)
  const [downloaded, setDownloaded] = useState(false)
  const [error, setError] = useState('')
  const { download, downloadingUnit } = useRouterInstallerDownload()

  useEffect(() => {
    const check = new AbortController()
    void getRouterInstallerAvailability(unit.id, check.signal)
      .then(result => { if (!check.signal.aborted) { setReview(result.mode === 'review'); setStatus(result.available ? 'ready' : 'unavailable') } })
      .catch(() => { if (!check.signal.aborted) setStatus('error') })
    return () => check.abort()
  }, [unit.id, revision])

  const downloadForUnit = async () => {
    setError('')
    const result = await download(unit.id)
    if (result === 'started') setDownloaded(true)
    if (result === 'unavailable') setStatus('unavailable')
    if (result === 'failed') setError('Não foi possível baixar o instalador. Confira sua conexão e o acesso à unidade.')
  }

  return (
    <div className="space-y-4">
      <p className="text-sm">Instalador Windows de <strong>{unit.name}</strong>.</p>
      {status === 'checking' && <p role="status" className="text-sm text-muted-foreground">Verificando o instalador…</p>}
      {status === 'unavailable' && <Alert variant="warning">O instalador ainda não está disponível para esta unidade.</Alert>}
      {status === 'error' && <Alert variant="error">Não foi possível consultar o instalador. Confira sua conexão e o acesso à unidade.</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      {status === 'ready' && <>
        <p className="text-sm text-muted-foreground">{review
          ? <>Extraia o ZIP em cada PC e execute <strong>ClimbeSoftRadRouterSetup.exe</strong>. Abra o Router pelo menu Iniciar, escolha o perfil da unidade e a pasta DICOM. O mesmo pacote pode vincular computadores por sete dias. O hospital confirma cada lote antes do envio.</>
          : <>Extraia o ZIP e abra o assistente para escolher a pasta que recebe os exames DICOM.</>}</p>
        {downloaded && <Alert variant="success">Download iniciado para {unit.name}.</Alert>}
        <Button loading={downloadingUnit !== null} loadingText="Preparando download…" onClick={() => void downloadForUnit()}>{downloaded ? 'Baixar novamente' : 'Baixar instalador'}</Button>
      </>}
      {(status === 'unavailable' || status === 'error') && (
        <Button variant="outline" onClick={() => { setStatus('checking'); setError(''); setRevision(value => value + 1) }}>Verificar novamente</Button>
      )}
    </div>
  )
}
