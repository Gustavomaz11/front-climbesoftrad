import type { WorkflowState } from '../features/exam-workflow/workflow.types'
import { apiRequestJson, HttpResponseError } from '../features/auth/auth-http-client'
export type HospitalFields = Record<string, string | number | null>
export interface HospitalAttachment { id: string; name: string; contentType?: string; sizeBytes: number; sent: boolean }
export interface HospitalAttachmentState { version: number; attachments: HospitalAttachment[] }
export interface PriorExamRequest { id: string; requestedAt: string; physicianName: string; observation: string; files: HospitalAttachment[] }

export interface HospitalReport {
  workflowState: WorkflowState
  physicianName: string | null
  startedAt: string | null
  deliveredAt: string | null
  resultId: string | null
  version: number | null
}

export interface HospitalIntake {
  report?: HospitalReport | null
  id: string
  unitId: string
  studyUid: string
  version: number
  status: 'RECEIVING' | 'DRAFT' | 'SUBMITTED'
  receipt?: { receiving: boolean; expected: number | null; validated: number; failed: number }
  fields: HospitalFields
  issues: string[]
  fileCount: number
  examId: string | null
  submittedFields: HospitalFields | null
  submittedAt: string | null
  destination: { companyId: string; companyName: string; recipientUnitId: string; unitName: string } | null
  files: Array<{ id: string; name: string; status: string; sizeBytes: number }>
  attachments?: HospitalAttachment[]
  priorExamRequest?: { intakeId: string; requestedAt: string; pendingCount: number } | null
}
export const listPriorExamRequests = (intakeId: string) =>
  apiRequestJson<PriorExamRequest[]>(`/hospital/intakes/${intakeId}/prior-exam-requests`, {}, { authenticated: true })
export const hospitalAttachmentMaxBytes = 10 * 1024 * 1024
export const sendPriorExamFile = (id: string, requestId: string, file: File) => {
  const body = new FormData()
  body.set('file', file, 'attachment')
  body.set('name', file.name)
  return apiRequestJson<HospitalAttachment>(`/hospital/intakes/${id}/prior-exam-requests/${requestId}/files`, { method: 'POST', body }, { authenticated: true })
}
export const addHospitalAttachment = (id: string, file: File, version: number) => {
  const body = new FormData()
  body.set('file', file, 'attachment')
  body.set('name', file.name)
  body.set('expectedVersion', String(version))
  return apiRequestJson<HospitalAttachmentState>(`/hospital/intakes/${id}/attachments`, { method: 'POST', body }, { authenticated: true })
}
export const removeHospitalAttachment = (id: string, fileId: string, version: number) =>
  apiRequestJson<HospitalAttachmentState>(`/hospital/intakes/${id}/attachments/${fileId}?expectedVersion=${version}`, { method: 'DELETE' }, { authenticated: true })
export const openHospitalAttachment = (id: string, fileId: string) =>
  apiRequestJson<{ url: string; contentType: string; downloadName?: string }>(`/hospital/intakes/${id}/attachments/${fileId}/access`, {}, { authenticated: true })
export const listHospitalIntakes = () => apiRequestJson<HospitalIntake[]>('/hospital/intakes', {}, { authenticated: true })
export interface ManualDeliveryReceipt { expected: number; validated: number; failed: number; intakeIds: string[] }
export const getManualDeliveryReceipt = (unitId: string, deliveryId: string) =>
  apiRequestJson<ManualDeliveryReceipt>(`/hospital/intakes/deliveries/${unitId}/${deliveryId}`, {}, { authenticated: true })
export const getHospitalIntake = (id: string) => apiRequestJson<HospitalIntake>(`/hospital/intakes/${id}`, {}, { authenticated: true })
export const getHospitalStudyDownload = (id: string) =>
  apiRequestJson<{ url: string; path?: string }>(`/hospital/intakes/${id}/images/download`, { method: 'POST' }, { authenticated: true })
export const saveHospitalIntake = (intake: HospitalIntake, fields: HospitalFields, submit: boolean) =>
  apiRequestJson(`/hospital/intakes/${intake.id}${submit ? '/submit' : ''}`, {
    method: submit ? 'POST' : 'PATCH', body: JSON.stringify({ expectedVersion: intake.version, fields }),
  }, { authenticated: true })
export const intakeError = (error: unknown) => error instanceof HttpResponseError && error.status === 409
  ? 'O estudo está recebendo arquivos ou foi atualizado. Aguarde o recebimento completo e reabra a conferência.'
  : error instanceof HttpResponseError && error.status === 403
    ? 'Seu acesso não permite esta operação. Verifique o vínculo com a unidade.'
    : 'Não foi possível concluir. Confira os campos e a conexão e tente novamente.'
