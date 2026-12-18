import { useEffect, useState } from 'react'
import { portalKind } from '@/portal/portal-navigation'
import { useAuthentication } from '../auth/auth-context'
import { apiRequestJson } from '../auth/auth-http-client'

interface Snapshot<T> { key: string; data?: T; failed: boolean }

interface QueueOptions<T> {
  refresh?: number
  delay?: number
  interval?: number
  onLoaded?: (data: T) => void
}

export function useLiveQueue<T>(path: string | null, options: QueueOptions<T> = {}) {
  const { refresh = 0, delay = 0, interval = 5_000, onLoaded } = options
  const { user } = useAuthentication()
  const key = [user?.id, user?.activeCompany?.id, user?.activeCompany?.selectedUnitId, path].join(':')
  const [result, setResult] = useState<Snapshot<T>>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    let loading = false
    const load = async () => {
      if (loading || document.hidden || signal.aborted) return
      loading = true
      try {
        const data = await apiRequestJson<T>(path, { signal }, { authenticated: true })
        if (signal.aborted) return
        setResult({ key, data, failed: false })
        onLoaded?.(data)
      } catch {
        if (!signal.aborted) setResult(last => ({ key, data: last?.key === key ? last.data : undefined, failed: true }))
      } finally {
        loading = false
      }
    }
    const first = window.setTimeout(() => void load(), delay)
    const timer = window.setInterval(() => void load(), interval)
    window.addEventListener('focus', load)
    document.addEventListener('visibilitychange', load)
    return () => {
      controller.abort()
      window.clearTimeout(first)
      window.clearInterval(timer)
      window.removeEventListener('focus', load)
      document.removeEventListener('visibilitychange', load)
    }
  }, [path, key, refresh, delay, interval, onLoaded])
  return result?.key === key ? result : undefined
}

export function useMyQueueCount() {
  const { user } = useAuthentication()
  const doctor = portalKind === 'sourad' && user?.role === 'DOCTOR' && user.permissions.includes('exams.view')
  const result = useLiveQueue<{ total: number }>(doctor ? '/exam-queue/mine/count' : null)
  return result?.data?.total ?? 0
}
