import { expect, it, vi } from 'vitest'
import { apiRequestJson } from '../auth/auth-http-client'
import { reportCompletionError, signAndSendReport } from './completed-report'
import { listMyReports } from './report-lifecycle-api'

vi.mock('../auth/auth-http-client', () => ({ apiRequestJson: vi.fn() }))

const prepare = (signature: { id: string } | null, deliveryHash: string | null) => {
  vi.mocked(apiRequestJson).mockReset()
    .mockResolvedValueOnce({ signature })
    .mockResolvedValueOnce({ deliveryHash })
    .mockResolvedValueOnce({ workflowVersion: 4 })
}

it.each(['1'.repeat(64), null])('uses the registered signature and submits the report exactly once (delivery %s)', async deliveryHash => {
  prepare({ id: 'signature' }, deliveryHash)
  vi.mocked(apiRequestJson).mockResolvedValueOnce({ id: 'signed', sentAt: deliveryHash ? '2026-12-17' : null })
  const report = await signAndSendReport('exam', 'draft', 'client')
  expect(report.id).toBe('signed')
  expect(vi.mocked(apiRequestJson).mock.calls).toEqual([
    ['/physicians/me/signature', {}, { authenticated: true }],
    ['/exams/exam/report/signature-preview', {}, { authenticated: true }],
    ['/exams/exam/workflow-status', {}, { authenticated: true }],
    ['/exams/exam/report/finalize', { method: 'POST', body: JSON.stringify({
      expectedVersion: 4, contentHash: 'draft', signatureId: 'signature', clientId: 'client', deliveryHash,
    }) }, { authenticated: true }],
  ])
})

it('does not finalize when the physician has no registered signature', async () => {
  prepare(null, '1'.repeat(64))
  const message = await signAndSendReport('exam', 'draft', 'client').catch(reportCompletionError)
  expect(message).toContain('Cadastre a imagem da sua assinatura')
  expect(apiRequestJson).toHaveBeenCalledTimes(3)
})

it('aborts if the delivery cannot be checked', async () => {
  vi.mocked(apiRequestJson).mockReset()
    .mockResolvedValueOnce({ signature: { id: 'signature' } })
    .mockRejectedValueOnce(new Error('Sem conexão'))
    .mockResolvedValueOnce({ workflowVersion: 4 })
  await expect(signAndSendReport('exam', 'draft', 'client')).rejects.toThrow('Sem conexão')
  expect(apiRequestJson).toHaveBeenCalledTimes(3)
})

it('uses only search and pagination for the authenticated physician history', async () => {
  await listMyReports('  Hospital A & B  ', 2, 10)
  expect(apiRequestJson).toHaveBeenLastCalledWith('/reports/mine?search=Hospital+A+%26+B&page=2&pageSize=10', {}, { authenticated: true })
})
