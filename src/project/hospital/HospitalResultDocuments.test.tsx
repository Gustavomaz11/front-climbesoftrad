import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { DeliveryContents } from '../features/reports/SendReportModal'
import type { HospitalResultDocument, HospitalResultAttachment } from '../features/reports/completed-report'
import { ReceivedDocuments } from './HospitalResults'
import { DeliveredAttachments, HospitalResultDocuments } from './HospitalResultDocuments'

vi.mock('../features/reports/CompletedReportView', () => ({ CompletedReportView: () => <article>Laudo assinado</article> }))
vi.mock('../features/prescriptions/ReadOnlyPrescription', () => ({ ReadOnlyPrescription: () => <article>Receita</article> }))

const pdf: HospitalResultAttachment = {
  id: 'attachment', name: 'orientações.pdf', category: 'QUESTIONNAIRE', sizeBytes: 14526, contentType: 'application/pdf',
}

it('shows the same signed prescription and attachment count in confirmation and hospital results', () => {
  const summary = { hasPrescription: true, attachmentCount: 2 }
  const modal = renderToStaticMarkup(<DeliveryContents preview={{ ...summary, unsignedPrescription: false }} />)
  const list = renderToStaticMarkup(<ReceivedDocuments {...summary} />)
  expect(modal).toContain('Laudo assinado')
  expect(modal).toContain('Prescrição Médica assinada')
  expect(modal).toContain('2 anexos do médico')
  expect(list).toContain('Prescrição Médica')
  expect(list).toContain('2 anexos')
})

it('warns about a draft only in the sender confirmation and keeps old report-only deliveries readable', () => {
  const summary = { hasPrescription: false, attachmentCount: 0 }
  const modal = renderToStaticMarkup(<DeliveryContents preview={{ ...summary, unsignedPrescription: true }} />)
  expect(modal).toContain('sem assinatura')
  expect(modal).not.toContain('Prescrição Médica assinada')
  expect(renderToStaticMarkup(<ReceivedDocuments {...summary} />)).not.toMatch(/anexo|prescrição/i)
  const html = renderToStaticMarkup(<HospitalResultDocuments document={{ id: 'version' } as HospitalResultDocument} onBack={() => {}} />)
  expect(html).toContain('Laudo assinado')
  expect(html).not.toMatch(/role="tab"|Prescrição Médica|Anexos/)
})

it('offers only the tabs delivered with this version and opens the report first', () => {
  const document = { id: 'version', exam: { patientName: 'Teste' }, attachments: [pdf] } as HospitalResultDocument
  const tabs = (value: HospitalResultDocument) =>
    renderToStaticMarkup(<HospitalResultDocuments document={value} onBack={() => {}} />)
  const attachments = tabs(document)
  expect(attachments.match(/role="tab"/g)).toHaveLength(2)
  expect(attachments).toContain('Anexos (1)')
  expect(attachments).not.toContain('Prescrição Médica')
  const complete = tabs({ ...document, prescription: {} as NonNullable<HospitalResultDocument['prescription']> })
  expect(complete.match(/role="tab"/g)).toHaveLength(3)
  expect(complete).toContain('Prescrição Médica')
  expect(complete).toContain('Laudo assinado')
  expect(complete).not.toContain('Receita')
})

it('offers a preview for a delivered PDF without embedding a permanent file URL', () => {
  const html = renderToStaticMarkup(<DeliveredAttachments resultId="version" files={[pdf]} />)
  expect(html).toContain('Visualizar orientações.pdf')
  expect(html).not.toMatch(/<iframe|href=|Baixar/)
})
