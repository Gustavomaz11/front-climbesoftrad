const MAGIC = 'CSRB001\n'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const invalid = () => new Error('Lote do Router incompleto ou inválido. Gere o arquivo novamente no Windows.')

export async function openRouterBatch(file: File, allowedUnits: string[]) {
  const prefix = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (prefix.length !== 12 || new TextDecoder().decode(prefix.subarray(0, 8)) !== MAGIC) throw invalid()
  const length = new DataView(prefix.buffer).getUint32(8, true)
  if (!length || length > 1024 * 1024 || 12 + length >= file.size || file.size > 16 * 1024 ** 3 + 1024 ** 2 + 12) throw invalid()
  let header
  try { header = JSON.parse(await file.slice(12, 12 + length).text()) } catch { throw invalid() }
  if (!header || header.version !== 1 || typeof header.unitId !== 'string' || !uuid.test(header.unitId) ||
      typeof header.batchId !== 'string' || !uuid.test(header.batchId) || !Array.isArray(header.items) ||
      !header.items.length || header.items.length > 10000) throw invalid()
  if (!allowedUnits.includes(header.unitId)) throw new Error('O lote pertence a uma unidade fora do seu acesso neste hospital.')
  const ids: string[] = [], files: File[] = []
  let offset = 12 + length
  for (const item of header.items) {
    if (!item || typeof item.id !== 'string' || !uuid.test(item.id) || !Number.isSafeInteger(item.size) ||
        item.size < 132 || item.size > 1024 ** 3 || offset + item.size > file.size) throw invalid()
    ids.push(item.id)
    // Blob slices let the existing resumable uploader read one instance at a time.
    files.push(new File([file.slice(offset, offset + item.size)], item.id + '.dcm', { type: 'application/dicom', lastModified: 0 }))
    offset += item.size
  }
  if (offset !== file.size || new Set(ids).size !== ids.length) throw invalid()
  return { unitId: header.unitId as string, files, plan: { id: header.batchId as string, items: ids } }
}
