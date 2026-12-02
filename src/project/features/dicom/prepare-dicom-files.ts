import type { FileEntry } from '@zip.js/zip.js'

export const maxDicomBytes = 1024 ** 3
const maxExpandedBytes = 4 * 1024 ** 3
const maxEntries = 10_000
const maxZipSnapshotBytes = 256 * 1024 ** 2
const dicomName = /\.(dcm|dicom|ima)$/i

class SelectionError extends Error {}

async function hasDicomHeader(file: Blob) {
  return file.size >= 132 && (await file.slice(128, 132).text()) === 'DICM'
}

async function openZipSource(file: File, signal: AbortSignal) {
  // A sequential read avoids repeated seeks in synchronized folders. Larger archives
  // stay file-backed so opening them does not require a second copy of the ZIP.
  if (file.size > maxZipSnapshotBytes) return file
  try {
    const stream = file.stream().pipeThrough(new TransformStream(), { signal })
    return await new Response(stream).blob()
  } catch {
    signal.throwIfAborted()
    throw new SelectionError('O navegador não conseguiu ler o ZIP. Confira se o arquivo está disponível no computador e selecione-o novamente.')
  }
}

interface Options {
  signal: AbortSignal
  instanceLimit: number
  onZipProgress?: (done: number, total: number | null) => void
}

export async function prepareDicomFiles(selected: File[], { signal, instanceLimit, onZipProgress }: Options) {
  const files: File[] = []
  const archiveChecksums = new Map<File, number>()
  let zipCount = 0
  let ignored = 0
  let expanded = 0
  let entries = 0
  const countEntry = () => {
    if (++entries > maxEntries) throw new SelectionError('Selecione até 10.000 itens por vez, incluindo o conteúdo dos ZIPs.')
  }
  const addFile = (file: File, crc32?: number) => {
    if (!file.size || file.size > instanceLimit) throw new SelectionError('Um arquivo DICOM está vazio ou excede o limite por arquivo.')
    files.push(file)
    if (crc32 !== undefined) archiveChecksums.set(file, crc32)
  }

  for (const source of selected) {
    signal.throwIfAborted()
    if (!/\.zip$/i.test(source.name) && !['application/zip', 'application/x-zip-compressed'].includes(source.type)) {
      countEntry()
      if (!dicomName.test(source.name) && !await hasDicomHeader(source)) {
        throw new SelectionError('Formato incompatível. Escolha arquivos DICOM ou um ZIP com exames DICOM.')
      }
      addFile(source)
      continue
    }

    onZipProgress?.(0, null)
    const { BlobReader, BlobWriter, ZipReader } = await import('@zip.js/zip.js')
    // Entry data streams from the Blob. The ZIP reader requests the directory in a single slice.
    class BoundedBlobReader extends BlobReader {
      override readUint8Array(offset: number, length: number) {
        if (length > 64 * 1024 ** 2) throw new SelectionError('O índice do ZIP é muito grande. Divida os exames em mais de um ZIP.')
        return super.readUint8Array(offset, length)
      }
    }
    const blob = await openZipSource(source, signal)
    signal.throwIfAborted()
    const reader = new ZipReader(new BoundedBlobReader(blob), {
      useWebWorkers: false, checkCrc32: true, checkOverlappingEntry: true, signal,
    })
    try {
      const members: FileEntry[] = []
      for await (const entry of reader.getEntriesGenerator()) {
        signal.throwIfAborted()
        countEntry()
        if (entry.encrypted) throw new SelectionError('O ZIP está protegido por senha. Selecione uma cópia sem senha.')
        if (entry.symlink) throw new SelectionError('O ZIP contém um link simbólico. Compacte os arquivos DICOM originais.')
        if (entry.directory === true) continue
        expanded += entry.uncompressedSize
        if (!Number.isSafeInteger(expanded) || expanded > maxExpandedBytes || entry.uncompressedSize > maxDicomBytes) {
          throw new SelectionError('O conteúdo do ZIP excede 1 GB por arquivo ou 4 GB descompactados por seleção.')
        }
        members.push(entry)
      }

      const before = files.length
      onZipProgress?.(0, members.length)
      for (const [index, entry] of members.entries()) {
        signal.throwIfAborted()
        const name = entry.filename.split(/[\\/]/).pop() || ''
        const data = await entry.getData(new BlobWriter('application/dicom'), { signal })
        if (name && !/^DICOMDIR$/i.test(name) && await hasDicomHeader(data)) {
          const file = new File([data], name, { type: 'application/dicom', lastModified: entry.lastModDate?.getTime() || 0 })
          addFile(file, entry.crc32)
        } else if (dicomName.test(name) && !name.startsWith('._')) {
          throw new SelectionError('O ZIP contém um arquivo de imagem sem cabeçalho DICOM válido. Confira o conteúdo e tente novamente.')
        } else {
          ignored++
        }
        onZipProgress?.(index + 1, members.length)
      }
      if (files.length === before) throw new SelectionError('Nenhum arquivo DICOM foi encontrado no ZIP. Confira o conteúdo selecionado.')
      zipCount++
    } catch (error) {
      signal.throwIfAborted()
      if (error instanceof SelectionError) throw error
      throw new SelectionError('Não foi possível ler o ZIP. Confira se está completo, sem senha e pode ser aberto no computador.')
    } finally {
      await reader.close()
    }
  }
  signal.throwIfAborted()
  return { files, zipCount, ignored, archiveChecksums }
}
