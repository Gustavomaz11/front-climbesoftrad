import { EditorContent, useEditor } from '@tiptap/react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getExamPrescription } from '../prescriptions/prescription-api'
import type { ExamPrescription } from '../prescriptions/prescription.types'
import { PrescriptionSignatureBlock } from '../prescriptions/components/PrescriptionSignatureBlock'
import { CompletedReportView } from '../reports/CompletedReportView'
import { getCompletedReport, type CompletedReport } from '../reports/completed-report'
import { reportEditorExtensions } from '../reports/report-editor.extensions'

function HistoricalPrescription({ value }: { value: ExamPrescription }) {
  const editor = useEditor({ extensions: reportEditorExtensions, content: value.content, editable: false }, [value])
  return <article className="report-document mx-auto max-w-3xl space-y-4 rounded border bg-card p-6">
    <h2 className="text-xl font-bold">Prescrição anterior · Somente consulta</h2>
    <p>{value.exam.patientName} · {value.exam.studyDescription} · {new Date(value.exam.performedAt).toLocaleDateString('pt-BR')}</p>
    {value.presentation.headerText && <p className="whitespace-pre-line">{value.presentation.headerText}</p>}
    <EditorContent editor={editor} />
    {value.signature ? <PrescriptionSignatureBlock signature={value.signature} signatureText={value.presentation.signatureText} /> : <p className="text-sm text-muted-foreground">Prescrição sem assinatura.</p>}
    {value.presentation.footerText && <p className="whitespace-pre-line text-sm">{value.presentation.footerText}</p>}
  </article>
}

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
    {typeof document === 'string' ? <p role="status">{document}</p> : <HistoricalPrescription value={document} />}
  </main>
}
