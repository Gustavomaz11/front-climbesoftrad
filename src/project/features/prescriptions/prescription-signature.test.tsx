import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { apiRequestJson } from '../auth/auth-http-client'
import { DocumentSignatureModal } from '../physicians/components/DocumentSignatureModal'
import { PrescriptionSignatureBlock } from './components/PrescriptionSignatureBlock'
import { recordPrescriptionPrint, signExamPrescription } from './prescription-api'

vi.mock('../auth/auth-http-client', () => ({ apiRequestJson: vi.fn() }))
vi.mock('../../components/ui/Modal', () => ({
  Modal: ({ title, children }: { title: string; children: ReactNode }) => <section>{title}{children}</section>,
}))

const identity = {
  userId: 'user-1', name: 'Dra. Teste', crm: '98765/SE', specialty: 'Radiologia', signedAt: '2026-12-16T12:00:00Z',
}
const image = { id: 'image-1', dataUrl: 'data:image/png;base64,AA==', sha256: 'abc', registeredAt: '2026-12-15T12:00:00Z' }

it('includes the selected signature image, physician identity and signing time in the prescription', () => {
  const html = renderToStaticMarkup(<PrescriptionSignatureBlock signature={{ ...identity, image }} signatureText="Equipe médica" />)
  expect(html).toContain('report-physician-signature')
  expect(html).toContain(`src="${image.dataUrl}"`)
  expect(html).toContain('Assinatura de Dra. Teste')
  expect(html).toContain('CRM 98765/SE')
  expect(html).toContain('Radiologia')
  expect(html).toContain('Equipe médica')
  expect(html).toContain('Assinada em')
  expect(html).not.toContain('sem imagem')
})

it('identifies an old text-only signature without fetching or inserting an image', () => {
  const html = renderToStaticMarkup(<PrescriptionSignatureBlock signature={identity} />)
  expect(html).toContain('Registro anterior sem imagem')
  expect(html).not.toContain('<img')
})

it.each(['prescription', 'report'] as const)('keeps %s confirmation disabled until the signature loads', kind => {
  const html = renderToStaticMarkup(<DocumentSignatureModal open kind={kind} busy={false} error=""
    patientName="Paciente de teste" onClose={() => {}} onSign={() => {}} />)
  expect(html).toContain('Carregando assinatura')
  expect(html).toContain('Paciente de teste')
  expect(html).toMatch(/<input [^>]*disabled/)
  expect(html).toMatch(/<button [^>]*disabled[^>]*>Assinar/)
  expect(html).toContain(kind === 'prescription' ? 'nesta prescrição' : 'deste laudo')
})

it('submits the confirmed ID and protocol selection without sending the signature image from the browser', async () => {
  const content = { type: 'doc' }
  await signExamPrescription('exam', content, image.id, 'selection')
  expect(apiRequestJson).toHaveBeenCalledWith('/exams/exam/prescription/sign', {
    method: 'PUT', body: JSON.stringify({ content, signatureId: image.id, protocolSelectionId: 'selection' }),
  }, { authenticated: true })
  await recordPrescriptionPrint('exam', { ...identity, image })
  expect(apiRequestJson).toHaveBeenCalledWith('/exams/exam/prescription/print', {
    method: 'POST', body: JSON.stringify({ signatureId: image.id, signedAt: identity.signedAt }),
  }, { authenticated: true })
})
