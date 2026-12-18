import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { QueueBadge } from '@/portal/QueueBadge'
import { ExamsTable } from '../components/ExamsTable'
import type { Exam } from '../exam.types'
import { QueueActions } from './QueueActions'
import { QueueFilters } from './QueueFilters'
import { physicianQueues, queuePath } from './exam-queue-api'

const doctors = [
  { userId: 'one', name: 'Médico A', crm: '00001/SE', unitIds: ['central'] },
  { userId: 'two', name: 'Médico B', crm: '00002/SE', unitIds: ['central'] },
]
const counts = [
  { userId: null, name: null, total: 25 },
  { userId: 'two', name: 'Médico B', total: 11 },
  { userId: 'old', name: 'Outro responsável', total: 3 },
]

it('displays unfiltered totals and keeps assigned owners visible even when no longer selectable', () => {
  const { available, assigned, choices } = physicianQueues(doctors, counts)
  expect([available, assigned]).toEqual([25, 14])
  expect(choices.map(choice => choice.total)).toEqual([0, 11, 3])
  const html = renderToStaticMarkup(<QueueFilters value={{ scope: 'ASSIGNED', search: '', physician: 'two' }}
    doctors={doctors} counts={counts} onChange={() => {}} />)
  expect(html).toMatch(/Sem atribuição.*25.*Filas dos médicos.*14.*Todos os médicos.*Médico A.*Médico B.*Outro responsável/)
})

it('sends the doctor filter only for assigned work and encodes the patient search', () => {
  const path = queuePath('ASSIGNED', 'one', ' João & Maria ', 2)
  expect(path).toContain('physicianUserId=one')
  expect(path).toContain('page=2')
  expect(path).toContain('patientName=Jo%C3%A3o+%26+Maria')
  expect(queuePath('UNASSIGNED', 'one', '', 1)).not.toContain('physicianUserId')
})

const renderRow = (overrides: Partial<Exam> = {}, canRead = true) => {
  const exam = {
    id: 'study', patientName: 'Paciente de teste', unit: 'Unidade', birthDate: '1990-01-01',
    studyDescription: 'Teste', performedAt: '2026-12-18T08:50:00', workflowState: 'READY', priority: 'ROTINA',
    priorExamCount: 1, documentCount: 2, imageInstanceCount: 3, ...overrides,
  } as Exam
  return renderToStaticMarkup(<ExamsTable page={1} pageSize={10} total={1} loading={false} exams={[exam]}
    onPageChange={() => {}} permissions={['reports.view', 'reports.edit']} isAdmin
    renderActions={row => <QueueActions exam={row} canRead={canRead} canAssign
      onAssign={() => {}} onError={() => {}} onFiles={() => {}} />} />)
}

it('offers the management actions without opening the editor or exposing attachment actions without permission', () => {
  const html = renderRow()
  expect(html).toMatch(/Atribuir exame.*Baixar DICOM.*Documentos e anexos.*\(2\).*Exames anteriores.*\(1\)/)
  expect(html).not.toMatch(/Abrir laudário|Prescrição Médica|Anexar arquivos|Clique duas vezes/)
  expect(renderRow({}, false)).not.toMatch(/Baixar DICOM|Documentos e anexos|Exames anteriores/)
})

it('distinguishes assignment from work in progress and a saved draft without offering reassignment', () => {
  const owner = { reportingUserId: 'one', reportingUserName: 'Médico A' }
  const waiting = renderRow(owner)
  expect(waiting).toMatch(/Atribuído.*Médico A/)
  expect(waiting).not.toMatch(/Atribuir exame|Laudando/)
  expect(renderRow({ ...owner, workflowState: 'IN_PROGRESS' })).toContain('Laudando')
  expect(renderRow({ ...owner, workflowState: 'TYPED' })).toContain('Digitado')
})

it('shows the full personal count only when nonzero', () => {
  expect(renderToStaticMarkup(<QueueBadge count={0} />)).toBe('')
  expect(renderToStaticMarkup(<QueueBadge count={124} sidebar />)).toContain('>124<')
})
