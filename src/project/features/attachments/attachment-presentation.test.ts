import { expect, it } from 'vitest'
import { attachmentActionLabel, canPreviewAttachment, visibleAttachments } from './attachment-presentation'
import type { ExamAttachment } from './exam-attachments.types'

it('separates the hospital response from current documents and their older versions', () => {
  const document = { id: 'current', current: true, category: 'HOSPITAL' } as ExamAttachment
  const old = { ...document, id: 'old', current: false }
  const prior = { ...document, id: 'prior', priorExamRequestId: 'request' }
  const files = [document, prior, old]
  expect(visibleAttachments(files, false, false)).toEqual([document])
  expect(visibleAttachments(files, false, true)).toEqual([document, old])
  expect(visibleAttachments(files, true, false)).toEqual([prior])
})

it.each(['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'])('previews %s inline', contentType => {
  expect(attachmentActionLabel({ name: 'sem extensão', contentType })).toBe('Visualizar')
  expect(canPreviewAttachment(contentType)).toBe(true)
})

it('downloads DICOM and keeps unverified binaries, SVG and HTML out of the preview', () => {
  expect(attachmentActionLabel({ name: 'imagem', contentType: 'application/dicom' })).toBe('Baixar DICOM')
  expect(attachmentActionLabel({ name: 'imagem.DCM', contentType: 'application/octet-stream' })).toBe('Baixar DICOM')
  expect(attachmentActionLabel({ name: 'anterior.pdf', contentType: 'application/octet-stream' })).toBe('Abrir')
  for (const type of ['application/dicom', 'application/octet-stream', 'application/zip', 'image/svg+xml', 'text/html']) {
    expect(canPreviewAttachment(type)).toBe(false)
  }
})
