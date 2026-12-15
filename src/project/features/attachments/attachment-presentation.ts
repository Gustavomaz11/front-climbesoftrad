import type { ExamAttachment } from './exam-attachments.types'

const previewTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'])

export function canPreviewAttachment(contentType: string) {
  return previewTypes.has(contentType)
}

export function attachmentActionLabel(file: { name: string; contentType?: string }) {
  if (canPreviewAttachment(file.contentType ?? '')) return 'Visualizar'
  if (file.contentType === 'application/dicom' || /\.(dcm|dicom)$/i.test(file.name)) return 'Baixar DICOM'
  // The API checks the contents of older binary uploads when they are opened.
  if (/\.(pdf|jpe?g|png|gif|webp)$/i.test(file.name)) return 'Abrir'
  return 'Baixar'
}

export function visibleAttachments(items: ExamAttachment[], prior: boolean, showVersions: boolean) {
  return items.filter(item => Boolean(item.priorExamRequestId) === prior && (item.current || (!prior && showVersions)))
}
