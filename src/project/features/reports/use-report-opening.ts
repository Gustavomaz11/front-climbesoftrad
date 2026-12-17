import { useEffect, useRef, useState } from 'react'
import { HttpResponseError } from '../auth/auth-http-client'
import type { AuthenticatedUser } from '../auth/auth.types'
import type { WorkflowStatus } from '../exam-workflow/use-workflow-status'
import { workflowAction } from '../exam-workflow/workflow-api'
import { closeReportSession } from './report-api'

export const canStartOnOpen = (user: Pick<AuthenticatedUser, 'id' | 'role' | 'permissions'>, status: WorkflowStatus) => {
  if (user.role !== 'DOCTOR' || !user.permissions.includes('reports.edit')) return false
  if (status.archivedAt || status.isPriorExam || status.editingUserId || status.releaseRequested) return false
  if (status.reportingUserId && status.reportingUserId !== user.id) return false
  if (status.workflowState === 'IN_PROGRESS') return !status.reportingUserId
  return ['TO_PREPARE', 'READY', 'TYPED'].includes(status.workflowState)
}

const openingError = (failure: unknown) => {
  if (failure instanceof HttpResponseError && failure.status === 403)
    return 'Você não tem autorização para assumir o laudo nesta unidade.'
  if (failure instanceof HttpResponseError && failure.status === 409)
    return 'Não foi possível assumir o exame. Confira se o hospital terminou o envio e se outro médico já abriu o laudário.'
  return 'Não foi possível assumir o exame. Verifique sua conexão e atualize a página.'
}

interface ReportOpening {
  examId: string | undefined
  clientId: string
  user: AuthenticatedUser | null
  status: WorkflowStatus | null
  refresh: () => void
  leaseHeld: boolean
}

export function useReportOpening({ examId, clientId, user, status, refresh, leaseHeld }: ReportOpening) {
  const opened = useRef(false)
  const pending = useRef<Promise<unknown> | null>(null)
  const [error, setError] = useState('')

  // Once the first heartbeat succeeds, useReportSession handles saving and closing.
  useEffect(() => {
    if (leaseHeld) pending.current = null
  }, [leaseHeld])

  useEffect(() => {
    if (!examId) return
    return () => {
      // The doctor may have gone back to the queue before the API responded.
      const request = pending.current
      pending.current = null
      if (request) void request.then(() => closeReportSession(examId, clientId)).catch(() => undefined)
    }
  }, [examId, clientId])

  useEffect(() => {
    if (!examId || !user || !status || opened.current) return
    // Polling, refocusing and closing an edit session must never claim a report again.
    opened.current = true
    if (!canStartOnOpen(user, status)) return
    pending.current = workflowAction(examId, 'start', status.workflowVersion, 'Elaboração iniciada ao abrir o laudário', { clientId })
    void pending.current
      .catch(failure => setError(openingError(failure)))
      .finally(refresh)
  }, [examId, clientId, user, status, refresh])

  return error
}
