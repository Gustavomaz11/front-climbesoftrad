import { expect, it, vi } from 'vitest'
import { apiRequestJson } from '../auth/auth-http-client'
import { saveExamModality } from './exam-modalities-api'

vi.mock('../auth/auth-http-client', () => ({ apiRequestJson: vi.fn() }))

it('sends only editable modality fields when saving an existing record', async () => {
  const fields = { code: 'CT', name: 'Tomografia', active: true }
  const record = { ...fields, standard: true }
  await saveExamModality(record, true)

  expect(apiRequestJson).toHaveBeenCalledWith(
    '/exam-modalities/CT',
    { method: 'PUT', body: JSON.stringify(fields) },
    { authenticated: true },
  )
})
