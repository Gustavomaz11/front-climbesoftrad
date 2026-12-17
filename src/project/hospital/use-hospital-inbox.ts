import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuthentication } from '../features/auth/auth-context'
import { getHospitalIntake, getManualDeliveryReceipt, listHospitalIntakes, type HospitalIntake } from './hospital-api'
import { hospitalStudyRows, needsHospitalReview, type ImportPhase, type ManualHospitalDelivery } from './manual-hospital-studies'

export const useHospitalInbox = () => {
  const { user } = useAuthentication()
  const [saved, setSaved] = useState<HospitalIntake[]>([])
  const [manual, setManual] = useState<ManualHospitalDelivery[]>([])
  const pending = useRef<ManualHospitalDelivery[]>([])
  const extra = useRef(new Set<string>())
  const updateManual = useCallback((change: (current: ManualHospitalDelivery[]) => ManualHospitalDelivery[]) => {
    pending.current = change(pending.current)
    setManual(pending.current)
  }, [])
  const rows = hospitalStudyRows(saved, manual)
  const [selected, setSelected] = useState<HospitalIntake | null>(null)
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [search, setSearch] = useState('')
  const [tab, setTab] = useState<'DRAFT' | 'SUBMITTED'>('DRAFT'), [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const canView = user?.permissions.includes('hospital.intake.view') ?? false
  const canSubmit = user?.permissions.includes('hospital.intake.submit') ?? false
  const refresh = useCallback(() => setRevision(value => value + 1), [])
  useEffect(() => {
    if (!canView) return
    let active = true
    let timer: number
    const load = async () => {
      try {
        const watching = pending.current.filter(batch => batch.phase === 'validating')
        const checks = await Promise.all(watching.map(async batch => {
          try { return { batch, receipt: await getManualDeliveryReceipt(batch.unitId, batch.id) } }
          catch { return { batch, receipt: null } }
        }))
        if (!active) return
        const result = await listHospitalIntakes()
        if (!active) return
        const recentIds = new Set(result.map(row => row.id))
        // Keep newly imported studies visible even outside the 200 most recent.
        for (const { batch, receipt } of checks) {
          if (receipt?.validated === batch.total) for (const id of receipt.intakeIds) extra.current.add(id)
        }
        for (const id of recentIds) extra.current.delete(id)
        const available = [...result]
        const missing = [...extra.current]
        for (let i = 0; i < missing.length; i += 8) {
          const details = await Promise.all(missing.slice(i, i + 8).map(id => getHospitalIntake(id).catch(() => null)))
          if (!active) return
          for (const detail of details) if (detail) available.push(detail)
        }
        setSaved(available)
        const ids = new Set(available.map(row => row.id))
        if (checks.length) updateManual(current => current.flatMap(batch => {
          const receipt = checks.find(check => check.batch === batch)?.receipt
          if (!receipt) return [batch]
          if (receipt.validated === batch.total && receipt.intakeIds.length && receipt.intakeIds.every(id => ids.has(id))) return []
          return [{ ...batch, receipt }]
        }))
        setError(checks.some(check => !check.receipt) ? 'A consulta da validação será repetida assim que a conexão estiver disponível.' : '')
        setSelected(current => {
          if (!current) return null
          const updated = available.find(row => row.id === current.id)
          if (updated?.status === 'RECEIVING') return null
          return updated && current.status === 'SUBMITTED' ? { ...current, report: updated.report } : current
        })
      } catch {
        if (active) setError('Não foi possível atualizar os estudos. Verifique sua conexão.')
      } finally {
        if (active) { setLoading(false); timer = window.setTimeout(load, 5000) }
      }
    }
    void load()
    return () => { active = false; window.clearTimeout(timer) }
  }, [canView, revision, updateManual])

  const startManual = (batch: ManualHospitalDelivery) => {
    updateManual(current => [batch, ...current.filter(item => item.id !== batch.id)])
    setTab('DRAFT')
    setSearch('')
    setNotice('')
    setSelected(current => current?.unitId === batch.unitId && batch.studies.some(study => study.studyUid === current.studyUid) ? null : current)
  }
  const markManual = (id: string, phase: ImportPhase) => {
    updateManual(current => current.map(item => item.id === id ? { ...item, phase } : item))
    if (phase === 'validating') refresh()
  }
  const discardManual = (id: string) => updateManual(current => current.filter(item => item.id !== id))
  const open = async (id: string) => {
    if (rows.find(row => row.id === id)?.status === 'RECEIVING') return
    try {
      const intake = await getHospitalIntake(id)
      if (!pending.current.some(batch => batch.unitId === intake.unitId && batch.studies.some(study => study.studyUid === intake.studyUid))) setSelected(intake)
    } catch { setError('Não foi possível abrir a conferência. Aguarde o recebimento completo e atualize a lista.') }
  }
  const visible = rows.filter(row => (tab === 'SUBMITTED' ? row.status === 'SUBMITTED' : needsHospitalReview(row)) &&
    [row.fields.patientName, row.fields.studyDescription, row.fields.accessionNumber, row.studyUid, row.report?.physicianName].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
  return { user, rows, selected, setSelected, error, notice, setNotice, search, setSearch, tab, setTab, loading, canView, canSubmit, refresh, open, visible, startManual, markManual, discardManual }
}
