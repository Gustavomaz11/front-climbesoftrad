import { parseDicom } from 'dicom-parser'
import type { HospitalFields } from '../../hospital/hospital-api'

export interface DicomStudySummary {
  studyUid: string
  fields: HospitalFields
  fileCount: number
}

export async function readDicomHeader(file: File) {
  const limit = Math.min(file.size, 16 * 1024 ** 2)
  const prefix = Math.min(limit, 256 * 1024)
  for (const size of new Set([prefix, limit])) {
    const bytes = new Uint8Array(await file.slice(0, size).arrayBuffer())
    try {
      const data = parseDicom(bytes, {
        untilTag: 'x0020000e', // SeriesInstanceUID follows the study and patient summary tags.
        inflater: () => { throw new Error('Dataset deflate') },
      })
      const studyUid = data.string('x0020000d')?.trim()
      if (!studyUid || studyUid.length > 64 || !/^\d+(\.\d+)+$/.test(studyUid)) continue
      const charset = data.string('x00080005')?.trim()
      const decoder = new TextDecoder(charset === 'ISO_IR 192' ? 'utf-8' : 'windows-1252')
      const text = (tag: string) => {
        const element = data.elements[tag]
        return element ? decoder.decode(data.byteArray.subarray(element.dataOffset, element.dataOffset + element.length)).replaceAll('\0', '').trim() : ''
      }
      const birth = text('x00100030')
      return { studyUid, fields: {
        patientName: text('x00100010').replace(/\^/g, ' ').trim(),
        birthDate: /^\d{8}$/.test(birth) ? birth.slice(0, 4) + '-' + birth.slice(4, 6) + '-' + birth.slice(6, 8) : '',
        studyDescription: text('x00081030'), modality: text('x00080060'),
        institutionName: text('x00080080'), accessionNumber: text('x00080050'),
      } }
    } catch { /* A long sequence can require a larger prefix before the study UID. */ }
  }
  return null
}

export async function readHospitalStudies(files: File[], signal: AbortSignal) {
  const studies = new Map<string, DicomStudySummary>()
  for (const file of files) {
    signal.throwIfAborted()
    const header = await readDicomHeader(file)
    if (!header) throw new Error('Não foi possível identificar o estudo de um dos arquivos. Confira se todos possuem um cabeçalho DICOM válido.')
    const existing = studies.get(header.studyUid)
    if (!existing) studies.set(header.studyUid, { ...header, fileCount: 1 })
    else {
      existing.fileCount++
      for (const [key, value] of Object.entries(header.fields)) {
        if (!existing.fields[key] && value) existing.fields[key] = value
      }
    }
  }
  signal.throwIfAborted()
  return [...studies.values()]
}
