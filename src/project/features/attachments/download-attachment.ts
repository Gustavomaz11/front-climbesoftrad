export function downloadAttachment(url: string, name = '') {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noreferrer'
  document.body.append(link)
  link.click()
  link.remove()
}

export async function downloadExamAttachment(access: { url: string; downloadName?: string }, originalName: string) {
  if (!access.downloadName) return downloadAttachment(access.url, originalName)

  // A signed cross-origin URL can override the download attribute with the original filename.
  // Only individual DICOM attachments (up to 10 MB) need a local URL. Study ZIPs stay streamed.
  let response: Response
  try {
    response = await fetch(access.url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  } catch {
    // Keep the direct download available if storage rejects cross-origin fetches.
    return downloadAttachment(access.url, access.downloadName)
  }
  if (!response.ok) throw new Error('Arquivo DICOM indisponível.')
  const localUrl = URL.createObjectURL(await response.blob())
  try {
    downloadAttachment(localUrl, access.downloadName)
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(localUrl), 60000)
  }
}
