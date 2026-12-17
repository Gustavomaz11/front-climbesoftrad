import { useEffect, useState } from 'react'
import { listPriorStudies, type PriorStudyHistory } from './prior-studies-api'

export function usePriorStudies(examId: string | undefined, reload: number) {
  const [result, setResult] = useState<{
    examId: string
    reload: number
    history: PriorStudyHistory | null
  } | null>(null)
  const current = result && result.examId === examId && result.reload === reload ? result : null

  useEffect(() => {
    if (!examId) return
    let active = true
    void listPriorStudies(examId)
      .then(history => { if (active) setResult({ examId, reload, history }) })
      .catch(() => { if (active) setResult({ examId, reload, history: null }) })
    return () => { active = false }
  }, [examId, reload])

  return { history: current?.history, failed: current?.history === null }
}
