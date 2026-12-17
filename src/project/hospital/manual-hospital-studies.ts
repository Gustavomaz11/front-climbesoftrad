import type { DicomStudySummary } from '../features/dicom/read-dicom-header'
import type { HospitalIntake, ManualDeliveryReceipt } from './hospital-api'

export type ImportPhase = 'uploading' | 'interrupted' | 'validating'
export interface ManualHospitalDelivery {
  id: string
  unitId: string
  studies: DicomStudySummary[]
  total: number
  phase: ImportPhase
  receipt?: ManualDeliveryReceipt
}
export type HospitalStudyRow = Pick<HospitalIntake, 'id' | 'unitId' | 'studyUid' | 'fields' | 'fileCount' | 'status' | 'receipt' | 'priorExamRequest' | 'report'> & {
  preparation?: ImportPhase | 'failed'
  failedDeliveryId?: string
}

export const hasPendingPriorRequest = (row: HospitalStudyRow) =>
  Boolean(row.priorExamRequest && row.priorExamRequest.pendingCount !== 0)

export const needsHospitalReview = (row: HospitalStudyRow) => row.status !== 'SUBMITTED' || hasPendingPriorRequest(row)

const studyKey = (unitId: string, uid: string) => unitId + ':' + uid

export function hospitalStudyRows(saved: HospitalIntake[], deliveries: ManualHospitalDelivery[]): HospitalStudyRow[] {
  const savedByStudy = new Map(saved.map(row => [studyKey(row.unitId, row.studyUid), row]))
  const pending = new Map<string, HospitalStudyRow>()
  for (const delivery of deliveries) {
    for (const study of delivery.studies) {
      const key = studyKey(delivery.unitId, study.studyUid)
      const remote = savedByStudy.get(key)
      const previous = pending.get(key)
      const phase = delivery.receipt?.failed ? 'failed' : delivery.phase
      // A previous draft for the same UID cannot be forwarded while the new images arrive.
      pending.set(key, {
        id: 'preparing:' + key, unitId: delivery.unitId, studyUid: study.studyUid,
        fields: remote?.fields ?? previous?.fields ?? study.fields,
        fileCount: (previous?.fileCount ?? 0) + study.fileCount,
        preparation: phase === 'failed' || previous?.preparation === 'failed' ? 'failed'
          : phase === 'interrupted' || previous?.preparation === 'interrupted' ? 'interrupted'
          : phase === 'uploading' || previous?.preparation === 'uploading' ? 'uploading' : 'validating',
        failedDeliveryId: phase === 'failed' ? delivery.id : previous?.failedDeliveryId,
        status: 'RECEIVING',
        receipt: remote?.status === 'RECEIVING' ? remote.receipt : undefined,
        priorExamRequest: remote?.priorExamRequest,
      })
    }
  }
  return [...pending.values(), ...saved.filter(row => !pending.has(studyKey(row.unitId, row.studyUid)))]
}
