import { apiRequestJson } from '../auth/auth-http-client'

export interface PriorStudy {
  id: string
  patientName: string
  birthDate: string
  unit: string
  modality: string
  studyDescription: string
  performedAt: string
  sameUnit: boolean
}

export interface PriorStudyHistory {
  current: { patientName: string; birthDate: string; unit: string }
  items: PriorStudy[]
}

export const listPriorStudies = (examId: string) =>
  apiRequestJson<PriorStudyHistory>(`/exams/${examId}/prior-studies`, {}, { authenticated: true })
