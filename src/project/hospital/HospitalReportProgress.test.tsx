import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import type { HospitalReport } from './hospital-api'
import { HospitalReportProgress } from './HospitalReportProgress'

const permissions: string[] = []
vi.mock('../features/auth/auth-context', () => ({
  useAuthentication: () => ({ user: { activeCompany: { id: 'hospital' }, permissions } }),
}))

const render = (report: Partial<HospitalReport> = {}) => renderToStaticMarkup(
  <MemoryRouter>
    <HospitalReportProgress unitId="unit" details report={{
      physicianName: 'Médica de teste', startedAt: '2026-12-17T12:00:00Z', workflowState: 'IN_PROGRESS',
      deliveredAt: null, resultId: null, version: null, ...report,
    }} />
  </MemoryRouter>,
)

it('distinguishes waiting for a doctor from a report already assigned to a named physician', () => {
  const waiting = render({ workflowState: 'READY', physicianName: null, startedAt: null })
  expect(waiting).toContain('Aguardando médico')
  expect(waiting).not.toContain('Assumido em')
  const active = render()
  expect(active).toContain('Laudando')
  expect(active).toContain('Médica de teste')
  expect(active).toContain('Assumido em')
  expect(active).not.toContain('/results/')
})

it('allows only results readers to follow the delivered version during a review', () => {
  const reviewed = { workflowState: 'REVIEW', resultId: 'v2', deliveredAt: '2026-12-17T15:00:00Z', version: 2 } as const
  expect(render(reviewed)).not.toContain('/results/')
  permissions.push('hospital.results.view')
  try {
    const html = render(reviewed)
    expect(html).toContain('Em reavaliação')
    expect(html).toContain('Abrir laudo recebido · v2')
    expect(html).toContain('/results/v2?company=hospital&amp;unit=unit')
    expect(render({ ...reviewed, deliveredAt: null })).not.toContain('/results/')
  } finally { permissions.length = 0 }
})
