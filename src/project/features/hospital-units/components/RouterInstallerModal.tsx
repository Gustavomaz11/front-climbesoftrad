import { useEffect, useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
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
  onClose: () => void
}

export function RouterInstallerModal({ units, justCreated, onClose }: Props) {
  const [choice, setChoice] = useState('')
  const unit = units.length === 1 ? units[0] : units.find(item => item.id === choice)
  return (
    <Modal open title={justCreated ? 'Unidade cadastrada' : 'Router de exames'} onClose={onClose}>
      {units.length > 1 && (
        <label className="mb-4 block text-sm font-medium">Unidade do hospital
          <NativeSelect className="mt-2" value={unit?.id ?? ''} onChange={event => setChoice(event.target.value)}>
            <option value="">Selecione a unidade</option>
            {units.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </NativeSelect>
        </label>
      )}
      {units.length === 0 && <Alert variant="warning">Seu usuário precisa de um vínculo com uma unidade ativa para baixar o Router.</Alert>}
      {unit && <InstallerForUnit key={unit.id} unit={unit} />}
    </Modal>
  )
}

function InstallerForUnit({ unit }: { unit: Unit }) {
  const [status, setStatus] = useState<Status>('checking')
  const [revision, setRevision] = useState(0)
  const [downloaded, setDownloaded] = useState(false)
  const [error, setError] = useState('')
  const { download, downloadingUnit } = useRouterInstallerDownload()

  useEffect(() => {
    const check = new AbortController()
    void getRouterInstallerAvailability(unit.id, check.signal)
      .then(result => { if (!check.signal.aborted) setStatus(result.available ? 'ready' : 'unavailable') })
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
        <p className="text-sm text-muted-foreground">No computador do hospital, extraia o ZIP se necessário e abra o assistente. Escolha a pasta que recebe os exames DICOM. Os estudos dessa pasta aparecerão em <strong>Envios de exames → Para conferir</strong>.</p>
        {downloaded
          ? <Alert variant="success">Download iniciado para {unit.name}.</Alert>
          : <Button loading={downloadingUnit !== null} loadingText="Preparando download…" onClick={() => void downloadForUnit()}>Baixar instalador</Button>}
      </>}
      {(status === 'unavailable' || status === 'error') && (
        <Button variant="outline" onClick={() => { setStatus('checking'); setError(''); setRevision(value => value + 1) }}>Verificar novamente</Button>
      )}
    </div>
  )
}
