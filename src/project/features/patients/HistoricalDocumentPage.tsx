import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getExamPrescription } from '../prescriptions/prescription-api'
import type { ExamPrescription } from '../prescriptions/prescription.types'
import { ReadOnlyPrescription } from '../prescriptions/ReadOnlyPrescription'
import { CompletedReportView } from '../reports/CompletedReportView'
import { getCompletedReport, type CompletedReport } from '../reports/completed-report'

export function HistoricalDocumentPage() {
  const { examId = '', kind } = useParams()
  return <HistoricalDocument key={examId + kind} examId={examId} kind={kind} />
}

function HistoricalDocument({ examId, kind }: { examId: string; kind?: string }) {
  const navigate = useNavigate()
  const [document, setDocument] = useState<CompletedReport | ExamPrescription | string>('Carregando documento…')
  useEffect(() => {
    let active = true
    const load = async () => {
      if (kind === 'reports') return (await getCompletedReport(examId, true)) ?? 'Este exame não possui laudo assinado.'
      if (kind === 'prescriptions') {
        const value = await getExamPrescription(examId)
        return value.updatedAt ? value : 'Este exame não possui prescrição registrada.'
      }
      return 'Documento indisponível.'
    }
    void load().then(value => { if (active) setDocument(value) })
      .catch(() => { if (active) setDocument('Documento indisponível para consulta neste contexto.') })
    return () => { active = false }
  }, [examId, kind])
  if (typeof document !== 'string' && 'finalizedAt' in document)
    return <CompletedReportView document={document} readOnly onBack={() => navigate('/dashboard')} />
  return <main className="mx-auto max-w-4xl space-y-4 p-6">
    <Link to="/dashboard" className="text-sm underline">Voltar aos exames</Link>
    {typeof document === 'string' ? <p role="status">{document}</p> : <ReadOnlyPrescription value={document} title="Prescrição anterior · Somente consulta" />}
  </main>
}
