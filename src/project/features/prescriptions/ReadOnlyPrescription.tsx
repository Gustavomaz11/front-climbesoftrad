import { EditorContent, useEditor } from '@tiptap/react'
import { reportEditorExtensions } from '../reports/report-editor.extensions'
import '../reports/report-editor.css'
import { PrescriptionSignatureBlock } from './components/PrescriptionSignatureBlock'
import type { ExamPrescription } from './prescription.types'

export function ReadOnlyPrescription({ value, title, onImageReady }: {
  value: ExamPrescription; title: string; onImageReady?: (id: string | null) => void
}) {
  const editor = useEditor({ extensions: reportEditorExtensions, content: value.content, editable: false }, [value])
  return (
    <article className="report-document completed-report mx-auto max-w-3xl space-y-4 rounded border bg-card p-6 print:border-0 print:p-0">
      <h2 className="text-xl font-bold">{title}</h2>
      <p>{value.exam.patientName} · {value.exam.studyDescription} · {new Date(value.exam.performedAt).toLocaleDateString('pt-BR')}</p>
      {value.presentation.headerText && <p className="whitespace-pre-line">{value.presentation.headerText}</p>}
      <EditorContent editor={editor} />
      {value.signature ? (
        <PrescriptionSignatureBlock signature={value.signature} signatureText={value.presentation.signatureText} onImageReady={onImageReady} />
      ) : <p className="text-sm text-muted-foreground">Prescrição sem assinatura.</p>}
      {value.presentation.footerText && <p className="whitespace-pre-line text-sm">{value.presentation.footerText}</p>}
    </article>
  )
}
