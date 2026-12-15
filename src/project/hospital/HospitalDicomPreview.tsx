import { StudyDownloadButton } from '../features/dicom/StudyDownloadButton'
import { getHospitalStudyDownload } from './hospital-api'

export const HospitalDicomPreview = ({ intakeId }: { intakeId: string }) => (
  <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/60 p-4" aria-label="Conferência das imagens DICOM">
    <div className="min-w-0 flex-1 basis-72">
      <h3 className="font-bold text-foreground">Conferência das imagens</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Extraia o ZIP e confira as imagens e a identificação do paciente em um visualizador DICOM local.
      </p>
    </div>
    <StudyDownloadButton key={intakeId} id={intakeId} getTicket={getHospitalStudyDownload} />
  </section>
)
