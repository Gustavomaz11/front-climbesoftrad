import { Download, History, Paperclip, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { downloadStudy, studyDownloadError } from '../../dicom/download-study'
import type { Exam } from '../exam.types'

interface Props {
  exam: Exam
  canRead: boolean
  canAssign: boolean
  onAssign: () => void
  onFiles: (section: 'documents' | 'prior') => void
  onError: (message: string) => void
}

export const QueueActions = ({ exam, canRead, canAssign, onAssign, onFiles, onError }: Props) => {
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    try { await downloadStudy(exam.id) }
    catch (failure) { onError(studyDownloadError(failure)) }
    finally { setBusy(false) }
  }
  const images = Boolean(exam.imageInstanceCount)
  const files = [
    { label: 'Documentos e anexos', icon: Paperclip, count: exam.documentCount, section: 'documents' },
    { label: 'Exames anteriores', icon: History, count: exam.priorExamCount, section: 'prior' },
  ] as const
  return <div className="flex flex-col items-center gap-2">
    {!exam.reportingUserId && <Button size="sm" className="w-auto! gap-2 bg-blue-600 px-3 text-xs text-white hover:bg-blue-700"
      aria-label={`Atribuir exame de ${exam.patientName}`} disabled={!canAssign} onClick={onAssign}>
      <UserRoundPlus aria-hidden="true" />Atribuir
    </Button>}
    {canRead && <div className="flex items-center justify-center gap-1">
      <span title={images ? 'Baixar DICOM' : 'Sem imagens DICOM'}>
        <Button size="icon" variant="outline" className="size-8" aria-label={`Baixar DICOM de ${exam.patientName}`}
          disabled={!images || busy} onClick={() => void download()}><Download /></Button>
      </span>
      {files.map(({ icon: Icon, label, count = 0, section }) => (
        <Button key={section} size="icon" variant="outline" className="relative size-8" title={label}
          aria-label={`${label} de ${exam.patientName} (${count})`} onClick={() => onFiles(section)}>
          <Icon />
          {count > 0 && <span className="absolute -top-1.5 -right-1 min-w-4 rounded-full bg-blue-600 px-1 text-[10px] leading-4 text-white">{count}</span>}
        </Button>
      ))}
    </div>}
  </div>
}
