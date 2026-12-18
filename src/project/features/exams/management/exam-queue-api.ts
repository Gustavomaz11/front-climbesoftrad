import { apiRequestJson } from '../../auth/auth-http-client'
import type { Exam, PaginatedExams } from '../exam.types'

export interface QueuePhysician {
  userId: string
  name: string
  crm: string
  unitIds: string[]
}

export interface QueueCount {
  userId: string | null
  name: string | null
  total: number
}
export interface QueuePage extends PaginatedExams { counts: QueueCount[] }

export type QueueScope = 'UNASSIGNED' | 'ASSIGNED'

export function queuePath(scope: QueueScope, physician: string, search: string, page: number) {
  const params = new URLSearchParams({ scope, page: String(page), pageSize: '10' })
  if (scope === 'ASSIGNED' && physician) params.set('physicianUserId', physician)
  if (search.trim()) params.set('patientName', search.trim())
  return '/exam-queue?' + params.toString()
}

export function physicianQueues(doctors: QueuePhysician[], counts: QueueCount[]) {
  const choices = new Map(doctors.map(doctor => [doctor.userId, {
    userId: doctor.userId, name: doctor.name, crm: doctor.crm, total: 0,
  }]))
  let assigned = 0
  let available = 0
  for (const { userId, name, total } of counts) {
    if (!userId) {
      available = total
      continue
    }
    assigned += total
    const doctor = choices.get(userId) ?? { userId, name: name || 'Médico indisponível', crm: '' }
    choices.set(userId, { ...doctor, total })
  }
  return { assigned, available, choices: [...choices.values()] }
}

export const assignExam = (exam: Pick<Exam, 'id' | 'workflowVersion'>, physicianUserId: string) =>
  apiRequestJson<{ id: string; physicianUserId: string; workflowVersion: number }>(
    `/exam-queue/${exam.id}/assign`,
    { method: 'POST', body: JSON.stringify({ physicianUserId, expectedVersion: exam.workflowVersion }) },
    { authenticated: true },
  )
