import { NativeSelect as SurfaceNativeSelect } from '@/components/ui/native-select'
import { useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { hasPermission } from '../auth/auth.types'
import { useStudyImages } from './use-study-images'
import { StudyDownloadButton } from './StudyDownloadButton'
export const StudyImagesPage = () => {
  const { examId } = useParams()
  const {
    user,
    images,
    history,
    previous,
    setPrevious,
    error,
    busy,
    finish,
    refresh,
    historical,
  } = useStudyImages(examId)
  const canDownload = !!user && hasPermission(user, 'exams.view') && hasPermission(user, 'attachments.view')
  const comparative = history.find(item => item.id === previous)
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="space-y-3 border-b bg-card p-4">
        <h1 className="text-xl font-bold">Imagens DICOM</h1>
        <p className="text-sm">
          {images
            ? (
                {
                  NO_IMAGES: 'Sem imagens',
                  RECEIVING: 'Recebendo imagens',
                  RECEIVED: 'Recebimento encerrado',
                } as Record<string, string>
              )[images.status]
            : 'Consultando…'}
          . A contagem não confirma completude clínica.
        </p>
        {images?.items.map((item) => (
          <p key={item.id} className="break-all text-xs">
            Estudo {item.studyUid} · {item.series} séries · {item.instances} instâncias ·{' '}
            Última entrada:{' '}
            {new Date(item.lastReceivedAt).toLocaleString('pt-BR')}
          </p>
        ))}
        <div className="flex flex-wrap gap-2">
          {canDownload && history.length > 0 && (
              <label className="text-sm">
                Comparativo
                <SurfaceNativeSelect
                  value={previous}
                  onChange={(event) => setPrevious(event.target.value)}
                  className="ml-2 rounded border p-2"
                >
                  <option value="">Apenas estudo atual</option>
                  {history.map((item) => (
                    <option key={item.id} value={item.id}>
                      {new Date(item.performedAt).toLocaleDateString('pt-BR')} ·{' '}
                      {item.studyDescription} · {item.unit}
                    </option>
                  ))}
                </SurfaceNativeSelect>
              </label>
          )}
          {examId && canDownload && <StudyDownloadButton id={examId} label={comparative ? 'Baixar DICOM atual' : 'Baixar DICOM'} />}
          {comparative && canDownload && <StudyDownloadButton key={comparative.id} id={comparative.id} label="Baixar DICOM anterior" />}
          {!historical && user && hasPermission(user, 'dicom.import') && (
            <Button disabled={busy} variant="ghost" onClick={() => void finish()}>
              Confirmar término do recebimento
            </Button>
          )}
          <Button variant="ghost" onClick={refresh}>
            Atualizar
          </Button>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </header>
      <p className="p-4 text-sm text-muted-foreground">
        {canDownload ? 'Extraia o ZIP e abra os arquivos em um visualizador DICOM local.' : 'Seu acesso não permite baixar as imagens deste exame.'}
      </p>
    </main>
  )
}
