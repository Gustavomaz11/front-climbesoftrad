import { downloadAttachment } from '../attachments/download-attachment'
import { apiUrl, HttpResponseError } from '../auth/auth-http-client'
import { getStudyDownload } from './dicom-api'

export type StudyTicket = (id: string) => Promise<{ url: string; path?: string }>

export async function downloadStudy(id: string, getTicket: StudyTicket = getStudyDownload) {
  const { path, url } = await getTicket(id)
  // The authorized ZIP response supplies the patient filename through Content-Disposition.
  downloadAttachment(path ? apiUrl(path) : url)
}

export function studyDownloadError(failure: unknown) {
  const status = failure instanceof HttpResponseError ? failure.status : 0
  if (status === 404) return 'Nenhuma imagem DICOM disponível para baixar.'
  if (status === 403) return 'Seu acesso não permite baixar este exame.'
  if (status === 409) return 'O estudo ainda aguarda conferência ou validação.'
  return 'Não foi possível baixar o exame. Tente novamente.'
}
