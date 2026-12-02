import { useEffect, useRef, useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { downloadRouterAssistant, getRouterInstallerAvailability, issueRouterSetupCode } from '../hospital-units-api'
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
  const selected = units.find(unit => unit.id === completeUnitId)
  return (
    <Modal open title={justCreated ? 'Unidade cadastrada' : 'Router de exames'} onClose={onClose}>
      {completeUnitId
        ? selected ? <InstallerForUnit key={selected.id} unit={selected} /> : <Alert variant="warning">A unidade escolhida no Windows está inativa ou fora do seu acesso na Gestão.</Alert>
        : units.length > 0 ? <SetupAssistant /> : <Alert variant="warning">Seu usuário precisa de um vínculo com uma unidade ativa para configurar o Router.</Alert>}
    </Modal>
  )
}

function SetupAssistant() {
  const inflight = useRef<AbortController | null>(null)
  const [working, setWorking] = useState<'download' | 'code' | null>(null)
  const [authorization, setAuthorization] = useState<{ code: string; expiresAt: string } | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => () => inflight.current?.abort(), [])

  const perform = async (action: 'download' | 'code') => {
    if (inflight.current) return
    const request = new AbortController()
    inflight.current = request
    setWorking(action); setError(''); setMessage('')
    try {
      if (action === 'code') {
        const result = await issueRouterSetupCode(request.signal)
        if (!request.signal.aborted) setAuthorization(result)
      } else {
        await downloadRouterAssistant(request.signal)
        if (!request.signal.aborted) setMessage('Download do assistente iniciado.')
      }
    } catch {
      if (!request.signal.aborted) setError(action === 'code' ? 'Não foi possível gerar o código para suas unidades.' : 'Não foi possível baixar o assistente Windows.')
    } finally {
      inflight.current = null
      if (!request.signal.aborted) setWorking(null)
    }
  }
  return <div className="space-y-4 text-sm">
    <p>Abra o assistente no computador do hospital. Com o código da Gestão, você escolhe a unidade e a pasta dos exames no Windows.</p>
    <div className="flex flex-wrap gap-2">
      <Button disabled={working !== null} loading={working === 'download'} onClick={() => void perform('download')}>Baixar assistente Windows</Button>
      <Button variant="outline" disabled={working !== null} loading={working === 'code'} onClick={() => void perform('code')}>{authorization ? 'Gerar novo código' : 'Gerar código'}</Button>
    </div>
    {authorization && <div className="space-y-1"><label className="block" htmlFor="router-code">Código de configuração</label>
      <input id="router-code" className="w-full rounded border bg-background p-2 font-mono" readOnly value={authorization.code} onFocus={event => event.target.select()} />
      <p className="text-xs text-muted-foreground">Válido até {new Date(authorization.expiresAt).toLocaleString('pt-BR')}.</p></div>}
    {message && <p role="status">{message}</p>}
    {error && <Alert variant="error">{error}</Alert>}
    <p className="text-muted-foreground">O assistente salva a escolha. O monitoramento começa após a instalação do Router da unidade.</p>
  </div>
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
