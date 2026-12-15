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
