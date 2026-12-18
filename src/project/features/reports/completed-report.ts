import type { WorkflowState } from '../exam-workflow/workflow.types'
import type { JSONContent } from '@tiptap/core'
import type { DocumentPresentation } from '../companies/company.types'
import type { ReportExamSummary } from './report.types'
import { apiRequestJson, HttpResponseError } from '../auth/auth-http-client'
import type { WorkflowStatus } from '../exam-workflow/use-workflow-status'
import { getOwnSignature, type PhysicianSignatureImage } from '../physicians/physician-signature-api'
import type { AttachmentAccess, ExamAttachment } from '../attachments/exam-attachments.types'
import type { ExamPrescription } from '../prescriptions/prescription.types'

export type ReportLayout = 'standard' | 'editor' | 'hospital'

export interface CompletedReport {
  signature?: PhysicianSignatureImage
  id: string
  examId: string
  version: number
  finalizedAt: string
  sentAt: string | null
  content: JSONContent
  presentation: DocumentPresentation
  exam: ReportExamSummary & { birthDate: string }
  physician: { name: string; crm: string }
  originUnitName: string | null
  digitallySigned: boolean
  physicianUserId?:string
  previousVersionId?:string|null
  revisionReason?:string|null
}
export interface DeliverySummary {
  attachmentCount: number
  hasPrescription: boolean
}
export type DeliveryPreview = DeliverySummary & { unsignedPrescription: boolean }
export type SignaturePreview = { originUnitName: string; documents: DeliveryPreview; deliveryHash: string }
  | { originUnitName: null; documents: null; deliveryHash: null }
export type HospitalResult = DeliverySummary & Omit<
  CompletedReport,
  'content' | 'presentation' | 'version' | 'digitallySigned'
> & { originUnitId: string; workflowState?: WorkflowState; version: number }
export type HospitalResultAttachment = Pick<ExamAttachment, 'id' | 'name' | 'contentType' | 'sizeBytes' | 'category'>
export type HospitalResultDocument = CompletedReport & {
  prescription?: ExamPrescription | null
  attachments?: HospitalResultAttachment[]
}
export const getCompletedReport = async (examId: string, historical = false) => {
  const result = await apiRequestJson<CompletedReport | { completion: null }>(
    `/exams/${examId}/report/completion${historical ? '?view=history' : ''}`,
    {},
    { authenticated: true },
  )
  return 'completion' in result ? null : result
}
class MissingReportSignature extends Error {}

export async function signAndSendReport(examId: string, contentHash: string, clientId: string) {
  const [{ signature }, { deliveryHash }, { workflowVersion }] = await Promise.all([
    getOwnSignature(),
    apiRequestJson<SignaturePreview>(`/exams/${examId}/report/signature-preview`, {}, { authenticated: true }),
    apiRequestJson<WorkflowStatus>(`/exams/${examId}/workflow-status`, {}, { authenticated: true }),
  ])
  if (!signature?.id) throw new MissingReportSignature()
  return apiRequestJson<CompletedReport>(
    `/exams/${examId}/report/finalize`,
    { method: 'POST', body: JSON.stringify({
      expectedVersion: workflowVersion, contentHash, signatureId: signature.id, clientId, deliveryHash,
    }) },
    { authenticated: true },
  )
}

export const getDeliveryPreview = (examId: string) =>
  apiRequestJson<DeliveryPreview>(`/exams/${examId}/report/delivery-preview`, {}, { authenticated: true })
export const sendReport = (examId: string, completionId: string) =>
  apiRequestJson<{ id: string; sentAt: string }>(
    `/exams/${examId}/report/send`,
    { method: 'POST', body: JSON.stringify({ completionId }) },
    { authenticated: true },
  )
export const listHospitalResults = () =>
  apiRequestJson<HospitalResult[]>('/hospital/results', {}, { authenticated: true })
export const getHospitalResult = (id: string) =>
  apiRequestJson<HospitalResultDocument>(`/hospital/results/${id}`, {}, { authenticated: true })
export const getHospitalResultAttachment = (id: string, attachmentId: string) =>
  apiRequestJson<AttachmentAccess>(`/hospital/results/${id}/attachments/${attachmentId}/access`, {}, { authenticated: true })
export const reportCompletionError = (error: unknown) => {
  if (error instanceof MissingReportSignature) return 'Cadastre a imagem da sua assinatura no perfil médico antes de assinar o laudo.'
  return error instanceof HttpResponseError && error.status === 409
    ? 'O exame, a assinatura ou os documentos podem ter mudado. Confira os dados e tente novamente.'
    : error instanceof HttpResponseError && error.status === 400
      ? 'Preencha o texto do laudo e confira as imagens anexadas antes de finalizar.'
      : error instanceof HttpResponseError && error.status === 403
        ? 'Seu acesso não permite esta operação. A finalização exige um médico cadastrado e autorizado para o hospital.'
        : 'Não foi possível concluir a operação. Confira a conexão e tente novamente.'
}
