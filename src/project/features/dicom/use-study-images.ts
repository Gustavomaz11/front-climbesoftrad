import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuthentication } from '../auth/auth-context'
import { hasPermission } from '../auth/auth.types'
import { examPatientHistory } from '../patients/patients-api'
import type { PatientExam } from '../patients/patient.types'
import { completeExamImages, getExamImages, type ExamImages } from './dicom-api'
export const useStudyImages = (examId: string | undefined) => {
  const { user } = useAuthentication(),
    [images, setImages] = useState<ExamImages | null>(null),
    [history, setHistory] = useState<PatientExam[]>([])
  const [params] = useSearchParams()
  const [previous, setPrevious] = useState(params.get('previousExamId') ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    if (!examId) return
    let active = true
    void getExamImages(examId)
      .then((value) => {
        if (!active) return
        setImages(value)
        setError('')
      })
      .catch(() => {
        if (active) setError('Imagens indisponíveis ou sem autorização neste contexto.')
      })
    if (user && hasPermission(user, 'patients.view') && hasPermission(user, 'attachments.view'))
      void examPatientHistory(examId)
        .then((value) => {
          if (active)
            setHistory(
              value.items.filter(
                (x) =>
                  x.id !== examId && new Date(x.performedAt) < new Date(value.current.performedAt),
              ),
            )
        })
        .catch(() => {})
    return () => {
      active = false
    }
  }, [examId, user, reload])
  const finish = async () => {
    if (!examId) return
    setBusy(true)
    try {
      await completeExamImages(examId, 'Término operacional confirmado pelo usuário')
      setReload((x) => x + 1)
    } catch {
      setError('Não foi possível registrar o término.')
    } finally {
      setBusy(false)
    }
  }
  return {
    user,
    historical: params.get('view') === 'history',
    images,
    history,
    previous,
    setPrevious,
    error,
    busy,
    finish,
    refresh: () => setReload((x) => x + 1),
  }
}
