import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { DeliveryContents } from '../features/reports/SendReportModal'
import type { HospitalResultDocument, HospitalResultAttachment } from '../features/reports/completed-report'
import { ReceivedDocuments } from './HospitalResults'
import { DeliveredAttachments, HospitalResultDocuments } from './HospitalResultDocuments'

vi.mock('../features/prescriptions/ReadOnlyPrescription', () => ({ ReadOnlyPrescription: () => <article>Receita</article> }))

const report: HospitalResultDocument = {
  id: 'version', examId: 'exam', version: 1, originUnitName: 'Hospital de teste',
  finalizedAt: '2026-12-17T09:55:10', sentAt: '2026-12-18T14:19:25', digitallySigned: false,
  physician: { name: 'André Silva', crm: '0000/SE' },
  exam: {
    id: 'exam', patientName: 'Paciente de teste', birthDate: '1990-01-01', companyId: 'company', unitId: 'unit',
    unit: 'Unidade de teste', modality: 'DX', studyDescription: 'Tórax', performedAt: '2026-12-16T12:00:00',
  },
  content: { type: 'doc', content: [{ type: 'paragraph' }] },
  presentation: { headerText: '', footerText: '', signatureText: '' },
}

const renderResult = (document: HospitalResultDocument) =>
  renderToStaticMarkup(<HospitalResultDocuments document={document} onBack={() => {}} />)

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
  const html = renderResult(report)
  expect(html).toContain('Paciente de teste')
  expect(html).not.toMatch(/role="tab"|Prescrição Médica|Anexos/)
})

it('uses the signed PDF layout and reserves space only for the populated bands', () => {
  const image = { dataUrl: 'data:image/png;base64,AAAA', scale: 80, x: 25, y: 90 }
  const header = { widthMm: 186, heightMm: 30, text: 'Clínica de teste', image }
  const footer = { widthMm: 120, heightMm: 15, text: '' }
  const html = renderResult({ ...report, presentation: {
    ...report.presentation, headerText: 'Antigo', reportLayout: { header, footer },
  } })
  expect(html).toContain('Clínica de teste')
  expect(html).toContain('object-position:25% 90%')
  expect(html).toContain('height:35mm')
  expect(html).toContain('<thead')
  expect(html).not.toMatch(/Antigo|<tfoot|report-band-footer/)
  const previous = renderResult({ ...report, presentation: { ...report.presentation, headerText: 'Antigo' } })
  expect(previous).toContain('Antigo')
  expect(previous).not.toContain('report-page-body')
})

it('groups only the four hospital actions before the paper and omits audit and management UI', () => {
  const html = renderResult(report)
  expect(html).toMatch(/<aside.*Voltar.*Imprimir.*Exportar PDF.*Solicitar Reavaliação.*<\/aside>.*<article/)
  expect(html.match(/<button\b/g)).toHaveLength(4)
  expect(html).not.toMatch(/Histórico de auditoria|Atualizar histórico|Autorizar outro médico|Assinatura, versões/)
  expect(html).not.toMatch(/Laudo assinado|Enviado ao hospital|Disponibilizado ao hospital|Versão finalizada pelo médico|Assinatura digital/)
})

it('uses the delivery time to the minute and the signer of this version above the signed paper', () => {
  const html = renderResult(report).replace(/<[^>]+>/g, '')
  expect(html).toContain('Laudo enviado em 18/12/2026 às 14:19 - Assinado pelo Dr. André Silva')
  expect(html).toMatch(/Assinado pelo Dr. André Silva.*Paciente de teste.*CRM 0000\/SE.*Finalizado em/)
  const titled = renderResult({ ...report, physician: { name: 'Dr. Pedro Silva', crm: '0001/SE' } })
  expect(titled).toContain('Assinado pelo Dr. Pedro Silva')
})

it('offers only the tabs delivered with this version and opens the report first', () => {
  const document = { ...report, attachments: [pdf] }
  const attachments = renderResult(document)
  expect(attachments.match(/role="tab"/g)).toHaveLength(2)
  expect(attachments).toContain('Anexos (1)')
  expect(attachments).not.toContain('Prescrição Médica')
  const complete = renderResult({ ...document, prescription: {} as NonNullable<HospitalResultDocument['prescription']> })
  expect(complete.match(/role="tab"/g)).toHaveLength(3)
  expect(complete).toContain('Prescrição Médica')
  expect(complete).toContain('Solicitar Reavaliação')
  expect(complete).not.toContain('Receita')
})

it('offers a preview for a delivered PDF without embedding a permanent file URL', () => {
  const html = renderToStaticMarkup(<DeliveredAttachments resultId="version" files={[pdf]} />)
  expect(html).toContain('Visualizar orientações.pdf')
  expect(html).not.toMatch(/<iframe|href=|Baixar/)
})
