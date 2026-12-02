import { useEffect, useRef, useState } from 'react'
import { openRouterBatch } from '../../hospital/router-review-batch'
import { maxDicomBytes, prepareDicomFiles } from './prepare-dicom-files'
import { readDicomHeader, readHospitalStudies, type DicomStudySummary } from './read-dicom-header'

const previewLimit = 20

async function previewFile(file: File) {
  const header = await readDicomHeader(file)
  return { name: file.name, patient: header ? header.fields.patientName || 'Nome ausente' : null, study: header?.studyUid }
}

export interface DicomSelection {
  files: File[]
  zipCount: number
  ignored: number
  archiveChecksums?: ReadonlyMap<File, number>
  batch?: Awaited<ReturnType<typeof openRouterBatch>>
  preview: Awaited<ReturnType<typeof previewFile>>[]
  studies: DicomStudySummary[]
}

export function useDicomSelection(hospitalIntake: boolean, allowedUnits: string[], limit: number | null) {
  const [selection, setSelection] = useState<DicomSelection | null>(null)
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
      let prepared: Omit<DicomSelection, 'preview' | 'studies'>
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
      setReading(hospitalIntake ? 'Identificando os estudos nos arquivos DICOM…' : 'Preparando a prévia…')
      const studies = hospitalIntake ? await readHospitalStudies(prepared.files, signal) : []
      const preview = []
      for (const file of hospitalIntake ? [] : prepared.files.slice(0, previewLimit)) {
        signal.throwIfAborted()
        preview.push(await previewFile(file))
      }
      signal.throwIfAborted()
      const result = { ...prepared, preview, studies }
      setSelection(result)
      return result
    } catch (err) {
      if (!signal.aborted) setError(err instanceof Error ? err.message : 'Não foi possível preparar os arquivos.')
    } finally {
      if (!signal.aborted) setReading('')
    }
  }

  return { selection, reading, error, choose, clear }
}
