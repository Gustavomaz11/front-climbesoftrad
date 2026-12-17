import { afterEach, expect, it, vi } from 'vitest'
import { downloadStudy } from '../dicom/download-study'
import { downloadExamAttachment } from './download-attachment'

function mockDownloadLink() {
  const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
  vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } })
  return link
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('leaves the ZIP filename to the download response and streams the study directly', async () => {
  const link = mockDownloadLink()
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await downloadStudy('exam', async () => ({ url: 'https://api.test/dicom-download/ticket' }))
  expect(link.download).toBe('')
  expect(link.href).toBe('https://api.test/dicom-download/ticket')
  expect(link.click).toHaveBeenCalledTimes(1)
  expect(fetch).not.toHaveBeenCalled()
})

it('uses the patient filename even when a DICOM attachment has a different storage filename', async () => {
  const link = mockDownloadLink()
  const url = 'https://storage.test/attachment'
  vi.stubGlobal('window', { setTimeout: vi.fn() })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('DICOM')))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local')
  await downloadExamAttachment({ url, downloadName: 'GUSTAVO_MACHADO_TRINDADE.dcm' }, 'anterior.dcm')
  expect(link.href).toBe('blob:local')
  expect(link.download).toBe('GUSTAVO_MACHADO_TRINDADE.dcm')
  expect(link.click).toHaveBeenCalledTimes(1)
})

it('keeps the original name for other documents', async () => {
  const link = mockDownloadLink()
  const url = 'https://storage.test/file'
  await downloadExamAttachment({ url }, 'Documento.docx')
  expect(link.href).toBe(url)
  expect(link.download).toBe('Documento.docx')
})

it('uses the direct download when the browser cannot read a cross-origin attachment', async () => {
  const link = mockDownloadLink()
  const url = 'https://storage.test/attachment'
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await downloadExamAttachment({ url, downloadName: 'ANA_MARIA.dicom' }, 'original.dicom')
  expect(link.href).toBe(url)
  expect(link.download).toBe('ANA_MARIA.dicom')
  expect(link.click).toHaveBeenCalledTimes(1)
})
