import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { ExamActionsMenu } from './ExamActionsMenu'

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: 'div', DropdownMenuContent: 'section', DropdownMenuItem: 'button',
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => children,
}))

const menu = (permissions: string[], eligible = true, count = 2) => renderToStaticMarkup(
  <ExamActionsMenu patientName="Paciente de teste" permissions={permissions} onAction={() => {}} hasImages
    canRequestPriorExams={eligible} documentCount={count} priorExamCount={count * 2} commentCount={0} />,
)

it('offers the DICOM download and identifies both file groups outside and inside the menu', () => {
  const html = menu(['exams.view', 'attachments.view', 'comparatives.manage'])
  expect(html).toContain('Baixar Exame')
  expect(html).not.toMatch(/Preparação e andamento|Abrir no visualizador/i)
  expect(html).toContain('Solicitar Exames Anteriores')
  expect(html).toContain('Documentos do Exame de Paciente de teste (2)')
  expect(html).toContain('Exames Anteriores de Paciente de teste (4)')
  expect(html).toContain('>Documentos do Exame<')
  expect(html).toContain('>Exames Anteriores<')
})

it('hides unavailable requests, counters without files and actions without permission', () => {
  const empty = menu(['exams.view', 'attachments.view', 'comparatives.manage'], false, 0)
  expect(empty).not.toContain('Solicitar Exames Anteriores')
  expect(empty).not.toContain('de Paciente de teste (')
  const restricted = menu(['exams.view', 'exams.viewer.open'])
  expect(restricted).not.toMatch(/Baixar Exame|Exames Anteriores|Documentos do Exame/)
})

it('places the DICOM and report buttons before the menu without repeating them inside', () => {
  const html = menu(['exams.view', 'attachments.view', 'reports.view', 'prescriptions.view'])
  const [row, dropdown] = html.split('<section')
  expect(row).toMatch(/aria-label="Baixar Exame de Paciente de teste".*aria-label="Abrir laudário de Paciente de teste".*aria-label="Ações do exame de Paciente de teste"/)
  expect(dropdown).toContain('Prescrição Médica')
  expect(dropdown).not.toMatch(/Baixar Exame|Abrir laudário/)
})

it('disables unavailable downloads and keeps prior reports read-only', () => {
  const renderPrior = (signed: boolean) => renderToStaticMarkup(
    <ExamActionsMenu patientName="Teste" permissions={['exams.view', 'attachments.view', 'reports.view']}
      isPriorExam hasSignedReport={signed} hasImages={false} commentCount={0} onAction={() => {}} />,
  )
  const prior = renderPrior(true)
  expect(prior).toMatch(/<button[^>]*aria-label="Baixar Exame de Teste"[^>]*disabled/)
  expect(prior).toContain('Consultar laudo anterior de Teste')
  expect(prior).not.toContain('Abrir laudário')
  expect(renderPrior(false)).not.toMatch(/Consultar laudo anterior|Abrir laudário/)
})

it('offers only the permitted shortcuts and hides an empty menu', () => {
  const report = menu(['reports.view'])
  expect(report).toContain('Abrir laudário')
  expect(report).not.toMatch(/Baixar Exame|Ações do exame/)
  expect(menu(['exams.view', 'attachments.view'])).not.toContain('Abrir laudário')
})
