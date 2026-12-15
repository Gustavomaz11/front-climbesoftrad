import { apiRequestJson } from '../auth/auth-http-client'
export interface ExamModalityRecord { code: string; name: string; active: boolean; standard: boolean }
export const listExamModalities = () => apiRequestJson<ExamModalityRecord[]>('/exam-modalities', {}, { authenticated: true })
export const saveExamModality = ({ code, name, active }: Pick<ExamModalityRecord, 'code' | 'name' | 'active'>, update: boolean) =>
  apiRequestJson<ExamModalityRecord>(
    '/exam-modalities' + (update ? '/' + encodeURIComponent(code) : ''),
    { method: update ? 'PUT' : 'POST', body: JSON.stringify({ code, name, active }) },
    { authenticated: true },
  )
