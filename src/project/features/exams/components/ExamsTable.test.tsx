import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ExamsTable } from './ExamsTable'
import { examReportAction } from '../exam-report-action'
import type { Exam } from '../exam.types'

const renderExam = (overrides: Partial<Exam> = {}) => {
  const exam = {
    id: 'synthetic-exam', patientName: 'Nome Completo de Teste', socialName: null,
    birthDate: '1980-01-01', sex: 'FEMININO', studyDescription: 'Estudo de teste',
    modality: 'CT', unit: 'Hospital de teste', priority: 'ROTINA',
    performedAt: '2026-11-11T12:00:00Z', workflowState: 'TO_PREPARE', commentCount: 0,
    ...overrides,
  } as Exam
  return renderToStaticMarkup(<ExamsTable exams={[exam]} total={1} page={1} pageSize={10} loading={false} onPageChange={() => {}} onAction={() => {}} permissions={[]} />)
}

const renderPatientCell = (socialName: string | null) => {
  const html = renderExam({ socialName })
  const cell = html.match(/<tbody[^>]*>[\s\S]*?<tr[^>]*>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>/)?.[1] ?? ''
  return { primary: cell.match(/<p[^>]*>(.*?)<\/p>/)?.[1], text: cell.replace(/<[^>]+>/g, '') }
}

describe('Patient identification in the ClimbeSoftRad queue', () => {
  it('keeps the full name primary and labels the social name separately', () => {
    const cell = renderPatientCell('Nome Social de Teste')
    expect(cell.primary).toBe('Nome Completo de Teste')
    expect(cell.text).toContain('Nome social: Nome Social de Teste')
  })
  it('keeps the full name when no social name is supplied', () => {
    const cell = renderPatientCell(null)
    expect(cell.primary).toBe('Nome Completo de Teste')
    expect(cell.text).not.toContain('Nome social:')
  })
})

describe('Exam details in the queue', () => {
  it('reports the image count and keeps the delivery status separate from the signature', () => {
    const html = renderExam({
      imageStatus: 'RECEIVED', imageSeriesCount: 1, imageInstanceCount: 1,
      workflowState: 'REVALIDATED', reportCompletionId: 'signed', reportHasOrigin: true,
    })
    expect(html).toContain('1 série · 1 instância')
    expect(html).toContain('Revalidado sem Modificação')
    expect(html).toContain('Pronto para envio')
    expect(html).not.toContain('Disponível no Hospital')
  })

  it('shows a study in transfer and identifies the reporting physician', () => {
    const html = renderExam({
      imageStatus: 'RECEIVING', imageSeriesCount: 2, imageInstanceCount: 50,
      workflowState: 'IN_PROGRESS', reportingUserName: 'Médico de teste',
    })
    expect(html).toContain('Recebendo imagens · 2 séries · 50 instâncias')
    expect(html).toContain('Responsável: Médico de teste')
  })
})

describe('Report shortcut in exam queues', () => {
  it('opens the same report as the menu for authorized users', () => {
    expect(examReportAction({ permissions: ['reports.view'] })).toBe('Abrir laudário')
    expect(examReportAction({ permissions: [], isAdmin: true })).toBe('Abrir laudário')
    expect(examReportAction({ permissions: ['exams.view'] })).toBeNull()
  })

  it('only offers read-only access to signed prior reports', () => {
    const prior = { permissions: ['reports.view'], isPriorExam: true, hasSignedReport: true }
    expect(examReportAction(prior)).toBe('Consultar laudo anterior')
    expect(examReportAction({ ...prior, hasSignedReport: false })).toBeNull()
    expect(examReportAction({ ...prior, permissions: [] })).toBeNull()
  })
})
