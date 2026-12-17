import { Download, Eye } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/ui/Button'
import { attachmentActionLabel, canPreviewAttachment } from '../features/attachments/attachment-presentation'
import { AttachmentViewer } from '../features/attachments/components/AttachmentViewer'
import { downloadExamAttachment } from '../features/attachments/download-attachment'
import { getHospitalResultAttachment } from '../features/reports/completed-report'
import { openHospitalAttachment, type HospitalAttachment } from './hospital-api'

type AttachmentSource = { intakeId: string; resultId?: never } | { resultId: string; intakeId?: never }

export function HospitalAttachmentButton({ intakeId, resultId, file, busy, onBusy, onError }: AttachmentSource & {
  file: Omit<HospitalAttachment, 'sent'>; busy: boolean
  onBusy: (busy: boolean) => void; onError: (message: string) => void
}) {
  const [preview, setPreview] = useState<{ url: string; contentType: string } | null>(null)
  const label = attachmentActionLabel(file)
  const open = async () => {
    if (busy) return
    onBusy(true)
    try {
      const access = resultId !== undefined
        ? await getHospitalResultAttachment(resultId, file.id)
        : await openHospitalAttachment(intakeId, file.id)
      if (canPreviewAttachment(access.contentType)) setPreview(access)
      else await downloadExamAttachment(access, file.name)
    } catch {
      onError('Não foi possível abrir o arquivo. Tente novamente.')
    } finally { onBusy(false) }
  }
  return <>
    <Button variant="ghost" size="sm" aria-label={`${label} ${file.name}`} disabled={busy}
      onClick={() => void open()} leftIcon={label.startsWith('Baixar') ? <Download size={15} /> : <Eye size={15} />}>
      {label}
    </Button>
    {preview && <AttachmentViewer attachment={{ ...file, ...preview }} onClose={() => setPreview(null)} />}
  </>
}
