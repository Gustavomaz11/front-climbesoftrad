import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '../../components/ui/Button'
import { useAuthentication } from '../auth/auth-context'
import { forceReleaseReport } from '../reports/report-lifecycle-api'
import type { WorkflowStatus } from './use-workflow-status'
import { workflowAction } from './workflow-api'
import { workflowLabels } from './workflow.types'

interface Props {
  id: string
  status: WorkflowStatus | null
  canTakeOver?: boolean
  alertsOnly?: boolean
  onChange: () => void
}

export const WorkflowEditorBanner = ({ id, status, canTakeOver, alertsOnly = false, onChange }: Props) => {
  const { user } = useAuthentication()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const locked = Boolean(status?.editingUserId && status.editingUserId !== user?.id)
  const takeover = canTakeOver && !locked && status?.workflowState === 'TYPED'
  const force = locked && user?.permissions.includes('reports.session.force')
  const disabled = busy || reason.trim().length < 10

  const submit = async () => {
    if (!status || disabled || (!takeover && !force)) return
    setBusy(true)
    setError('')
    try {
      if (takeover) await workflowAction(id, 'start', status.workflowVersion, reason, { takeoverReason: reason })
      else await forceReleaseReport(id, reason)
      onChange()
    } catch {
      setError(takeover
        ? 'Não foi possível assumir o laudo. Confira a justificativa e se outro painel está aberto.'
        : 'Não foi possível solicitar o encerramento.')
      onChange()
    } finally {
      setBusy(false)
    }
  }

  const historical = status?.workflowState === 'CANCELLED' || status?.archivedAt
  if (alertsOnly && !locked && !takeover && !historical && !error) return null
  return <aside className="report-editor-chrome flex flex-wrap items-center gap-3 border-b bg-amber-500/10 px-6 py-3 text-sm">
    {!alertsOnly && <p>{status ? `Estado: ${workflowLabels[status.workflowState]}${status.archivedAt ? ' · Arquivado' : ''}` : 'Verificando situação operacional…'}</p>}
    {!alertsOnly && user?.role === 'DOCTOR' && status?.reportingUserId === user.id && <Link className="font-semibold underline" to="/my-queue">Exame na Minha fila</Link>}
    {locked && <p>Laudário aberto por {status?.editingUserName ?? 'outro médico'}. Edição exclusiva.</p>}
    {(takeover || force) && <>
      <label className="w-full max-w-xl">Justificativa obrigatória
        <Textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={500} placeholder="Descreva o motivo (mínimo de 10 caracteres)" />
      </label>
      {takeover
        ? <Button size="sm" disabled={disabled} onClick={() => void submit()}>Assumir laudo digitado</Button>
        : <Button variant="outline" disabled={disabled || status?.releaseRequested} onClick={() => void submit()}>
          {status?.releaseRequested ? 'Aguardando salvamento do médico…' : 'Solicitar encerramento forçado'}
        </Button>}
    </>}
    {historical ? <p className="font-semibold">Consulta histórica. Gravação indisponível.</p> : null}
    {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
  </aside>
}
