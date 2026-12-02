import { expect, it } from 'vitest'
import type { HospitalIntake } from './hospital-api'
import { hospitalStudyRows, type ManualHospitalDelivery } from './manual-hospital-studies'

const study = { studyUid: '1.2.3.4', fileCount: 2, fields: { patientName: 'Paciente de teste' } }
const batch: ManualHospitalDelivery = { id: 'lote-a', unitId: 'unidade-a', total: 2, phase: 'uploading', studies: [study] }
const saved: HospitalIntake = {
  ...study, id: 'estudo-a', unitId: batch.unitId, version: 1, status: 'SUBMITTED', fileCount: 4,
  issues: [], examId: 'exame-a', submittedFields: study.fields, submittedAt: null, destination: null, files: [],
}

it('protege um estudo existente enquanto chegam novas imagens e preserva a separação entre unidades', () => {
  const other = { ...saved, id: 'estudo-b', unitId: 'unidade-b' }
  const rows = hospitalStudyRows([saved, other], [batch, { ...batch, id: 'lote-b', phase: 'validating' }])
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatchObject({ unitId: batch.unitId, studyUid: study.studyUid, fileCount: 4, status: 'RECEIVING', preparation: 'uploading' })
  expect(rows[1]).toEqual(other)
  const validated = { ...saved, status: 'DRAFT' as const, fileCount: 8 }
  expect(hospitalStudyRows([validated, other], [])).toEqual([validated, other])
})

it('mostra a falha do lote mesmo que outra seleção do mesmo estudo esteja em validação', () => {
  const failed = { ...batch, receipt: { expected: 2, validated: 0, failed: 1, intakeIds: [] } }
  expect(hospitalStudyRows([], [failed, { ...batch, id: 'lote-b', phase: 'validating' }])[0])
    .toMatchObject({ status: 'RECEIVING', preparation: 'failed', failedDeliveryId: failed.id })
})
