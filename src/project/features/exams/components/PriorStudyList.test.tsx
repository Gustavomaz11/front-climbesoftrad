import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { PriorStudyList } from './PriorStudyList'
import type { PriorStudy } from '../prior-studies-api'

const example = (id: string, sameUnit: boolean): PriorStudy => ({
  id, patientName: 'Paciente Teste', birthDate: '1992-04-02',
  unit: sameUnit ? 'Unidade A' : 'Unidade B', modality: 'CT', studyDescription: 'Tomografia ' + id,
  performedAt: '2026-10-' + id + 'T15:00:00Z', sameUnit,
})
const html = (items: PriorStudy[]) => renderToStaticMarkup(
  <PriorStudyList history={{
    current: { patientName: 'Paciente Teste', birthDate: '1992-04-02', unit: 'Unidade A' }, items,
  }} busy={false} setBusy={() => {}} />,
)

it('shows the matching unit first, keeping chronological order and DICOM downloads', () => {
  const page = html([example('20', false), example('16', true), example('10', true)])
  expect(page).toContain('02/04/1992')
  expect(page).toContain('Mesma unidade (2)')
  expect(page).toContain('Outras unidades (1)')
  expect(page.indexOf('Tomografia 16')).toBeLessThan(page.indexOf('Tomografia 10'))
  expect(page.indexOf('Tomografia 10')).toBeLessThan(page.indexOf('Tomografia 20'))
  expect(page.match(/Baixar DICOM/g)).toHaveLength(3)
  expect(page.match(/<button/g)).toHaveLength(3)
  expect(page).not.toMatch(/confiável|confirmado|confirmar/i)
})

it('shows one green 3 of 3 or yellow 2 of 3 badge per study', () => {
  const page = html([example('20', false), example('16', true), example('10', true)])
  expect(page.match(/text-green-800[^>]*>Acurácia · 3 de 3</g)).toHaveLength(2)
  expect(page.match(/text-yellow-800[^>]*>Acurácia · 2 de 3</g)).toHaveLength(1)
})

it('handles an empty result without any score or download', () => {
  const page = html([])
  expect(page).toContain('Nenhum DICOM anterior')
  expect(page).not.toMatch(/Baixar DICOM|Acurácia ·/)
})
