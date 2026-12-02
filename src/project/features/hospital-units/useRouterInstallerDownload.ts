import { useEffect, useRef, useState } from 'react'
import { HttpResponseError } from '../auth/auth-http-client'
import { downloadRouterInstaller } from './hospital-units-api'

export function useRouterInstallerDownload() {
  const transfer = useRef<AbortController | null>(null)
  const [downloadingUnit, setDownloadingUnit] = useState<string | null>(null)
  useEffect(() => () => transfer.current?.abort(), [])

  const download = async (unitId: string): Promise<'started' | 'unavailable' | 'failed' | undefined> => {
    if (transfer.current) return
    const controller = new AbortController()
    transfer.current = controller
    setDownloadingUnit(unitId)
    try {
      await downloadRouterInstaller(unitId, controller.signal)
      if (!controller.signal.aborted) return 'started'
    } catch (error) {
      if (!controller.signal.aborted) return error instanceof HttpResponseError && error.status === 503 ? 'unavailable' : 'failed'
    } finally {
      transfer.current = null
      if (!controller.signal.aborted) setDownloadingUnit(null)
    }
  }

  return { download, downloadingUnit }
}
