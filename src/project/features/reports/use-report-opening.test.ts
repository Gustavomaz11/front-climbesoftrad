import { describe, expect, it } from 'vitest'
import type { WorkflowStatus } from '../exam-workflow/use-workflow-status'
import { canStartOnOpen } from './use-report-opening'

const doctor = { id: 'doctor', role: 'DOCTOR' as const, permissions: ['reports.edit', 'reports.view'] }
const available: WorkflowStatus = {
  workflowState: 'TO_PREPARE', workflowVersion: 1, archivedAt: null, reportingUserId: null,
}

describe('opening the report editor', () => {
  it.each(['TO_PREPARE', 'READY', 'TYPED', 'IN_PROGRESS'] as const)('claims an unassigned %s exam', workflowState => {
    expect(canStartOnOpen(doctor, { ...available, workflowState })).toBe(true)
  })

  it('resumes a typed draft but never starts an active session twice', () => {
    const owned = { ...available, reportingUserId: doctor.id }
    expect(canStartOnOpen(doctor, { ...owned, workflowState: 'TYPED' })).toBe(true)
    expect(canStartOnOpen(doctor, { ...owned, workflowState: 'IN_PROGRESS' })).toBe(false)
    expect(canStartOnOpen(doctor, { ...owned, editingUserId: doctor.id })).toBe(false)
  })

  it('does not transfer another doctor’s work or override an editing lock', () => {
    expect(canStartOnOpen(doctor, { ...available, reportingUserId: 'other' })).toBe(false)
    expect(canStartOnOpen(doctor, { ...available, workflowState: 'TYPED', reportingUserId: 'other' })).toBe(false)
    expect(canStartOnOpen(doctor, { ...available, editingUserId: 'other' })).toBe(false)
    expect(canStartOnOpen(doctor, { ...available, releaseRequested: true })).toBe(false)
  })

  it('preserves read-only access, including comparative exams', () => {
    expect(canStartOnOpen({ ...doctor, role: 'ADMIN' }, available)).toBe(false)
    expect(canStartOnOpen({ ...doctor, role: 'USER' }, available)).toBe(false)
    expect(canStartOnOpen({ ...doctor, permissions: ['reports.view'] }, available)).toBe(false)
    expect(canStartOnOpen(doctor, { ...available, isPriorExam: true })).toBe(false)
    expect(canStartOnOpen(doctor, { ...available, archivedAt: '2026-12-01' })).toBe(false)
  })

  it.each(['SIGNED', 'RESIGNED', 'REVALIDATED', 'REVIEW', 'CANCELLED', 'PENDING', 'RECALLED'] as const)(
    'leaves %s untouched', workflowState => {
      expect(canStartOnOpen(doctor, { ...available, workflowState })).toBe(false)
    },
  )
})
