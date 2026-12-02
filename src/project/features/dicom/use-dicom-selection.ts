import { useEffect, useRef, useState } from 'react'
import { parseDicom } from 'dicom-parser'
import { openRouterBatch } from '../../hospital/router-review-batch'
import { maxDicomBytes, prepareDicomFiles } from './prepare-dicom-files'

const previewLimit = 20

async function previewFile(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 16 * 1024 ** 2).arrayBuffer())
  try {
    const data = parseDicom(bytes, {
      untilTag: 'x7fe00010',
      inflater: () => { throw new Error('Prévia indisponível') },
    })
    return {
      name: file.name, patient: data.string('x00100010')?.replace(/\^/g, ' ') || 'Nome ausente',
      study: data.string('x0020000d') || 'UID ausente',
    }
  } catch {
    return { name: file.name, patient: null, study: null }
  }
}

interface Selection {
  files: File[]
  zipCount: number
  ignored: number
  archiveChecksums?: ReadonlyMap<File, number>
  batch?: Awaited<ReturnType<typeof openRouterBatch>>
  preview: Awaited<ReturnType<typeof previewFile>>[]
}

export function useDicomSelection(hospitalIntake: boolean, allowedUnits: string[], limit: number | null) {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [reading, setReading] = useState('')
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  function clear() {
    controller.current?.abort()
    setSelection(null)
    setError('')
    setReading('')
  }

  async function choose(selected: File[]) {
    clear()
    controller.current = new AbortController()
    const { signal } = controller.current
    setReading('Lendo os arquivos…')
    try {
      let prepared: Omit<Selection, 'preview'>
      if (hospitalIntake && selected.some(file => /\.csrlote$/i.test(file.name))) {
        if (selected.length !== 1) throw new Error('Selecione um lote do Router por vez.')
        const batch = await openRouterBatch(selected[0]!, allowedUnits)
        prepared = { batch, files: batch.files, zipCount: 0, ignored: 0 }
      } else {
        prepared = await prepareDicomFiles(selected, {
          signal, instanceLimit: limit ?? maxDicomBytes,
          onZipProgress: (done, total) => {
            if (!signal.aborted) setReading(total === null ? 'Abrindo o ZIP no computador…' : 'Lendo ZIP… ' + done + ' de ' + total)
          },
        })
      }
      signal.throwIfAborted()
      setReading('Preparando a prévia…')
      const preview = []
      for (const file of prepared.files.slice(0, previewLimit)) {
        signal.throwIfAborted()
        preview.push(await previewFile(file))
      }
      signal.throwIfAborted()
      setSelection({ ...prepared, preview })
    } catch (err) {
      if (!signal.aborted) setError(err instanceof Error ? err.message : 'Não foi possível preparar os arquivos.')
    } finally {
      if (!signal.aborted) setReading('')
    }
  }

  return { selection, reading, error, choose, clear }
}
