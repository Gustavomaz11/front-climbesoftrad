import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { downloadStudy, studyDownloadError, type StudyTicket } from './download-study'

interface Props {
  id: string
  label?: string
  getTicket?: StudyTicket
}

export function StudyDownloadButton({ id, label = 'Baixar DICOM', getTicket }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const download = async () => {
    setBusy(true)
    setError('')
    try {
      await downloadStudy(id, getTicket)
    } catch (failure) {
      setError(studyDownloadError(failure))
    } finally { setBusy(false) }
  }
  return <div className="flex flex-col items-start gap-1">
    <Button type="button" size="sm" variant="outline" loading={busy} loadingText="Preparando download…" onClick={() => void download()}
      title="Baixar os arquivos DICOM originais em ZIP" leftIcon={<Download size={15} aria-hidden="true" />}>
      {label}
    </Button>
    {error && <p role="alert" className="max-w-56 text-left text-xs text-destructive">{error}</p>}
  </div>
}
