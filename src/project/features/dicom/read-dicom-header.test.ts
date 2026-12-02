import { describe, expect, it } from 'vitest'
import { readHospitalStudies } from './read-dicom-header'

// Explicit VR little endian. The fixtures contain metadata only.
function tag(group: number, element: number, vr: string, value: string | Uint8Array<ArrayBuffer>) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value
  const header = new Uint8Array(8)
  const view = new DataView(header.buffer)
  view.setUint16(0, group, true)
  view.setUint16(2, element, true)
  header.set(new TextEncoder().encode(vr), 4)
  view.setUint16(6, bytes.length + bytes.length % 2, true)
  return new Blob([header, bytes, bytes.length % 2 ? new Uint8Array([vr === 'UI' ? 0 : 32]) : ''])
}

function instance(study: string, description = '') {
  const syntax = tag(2, 16, 'UI', '1.2.840.10008.1.2.1')
  const length = new Uint8Array(4)
  new DataView(length.buffer).setUint32(0, syntax.size, true)
  return new File([new Uint8Array(128), 'DICM', tag(2, 0, 'UL', length), syntax,
    tag(8, 5, 'CS', 'ISO_IR 192'), tag(8, 96, 'CS', 'CT'), tag(8, 128, 'LO', 'Unidade de teste'),
    tag(8, 4144, 'LO', description), tag(16, 16, 'PN', 'Simulação^QA'), tag(16, 48, 'DA', '20000102'),
    tag(32, 13, 'UI', study), tag(32, 14, 'UI', study + '.1'),
  ], 'imagem.dcm')
}

describe('estudos identificados para a conferência do hospital', () => {
  it('lê todos os arquivos, agrupa pelo UID e completa os metadados com as imagens seguintes', async () => {
    const files = [...Array.from({ length: 20 }, () => instance('1.2.3.1')), instance('1.2.3.1', 'Primeiro exame'), instance('1.2.3.2', 'Segundo exame')]
    const studies = await readHospitalStudies(files, new AbortController().signal)
    expect(studies).toHaveLength(2)
    expect(studies[0]).toMatchObject({ studyUid: '1.2.3.1', fileCount: 21, fields: {
      patientName: 'Simulação QA', birthDate: '2000-01-02', studyDescription: 'Primeiro exame',
      modality: 'CT', institutionName: 'Unidade de teste',
    } })
    expect(studies[1]).toMatchObject({ studyUid: '1.2.3.2', fileCount: 1, fields: { patientName: 'Simulação QA', studyDescription: 'Segundo exame' } })
  })

  it('recusa a identificação inválida e interrompe uma leitura cancelada', async () => {
    await expect(readHospitalStudies([instance('sem-uid')], new AbortController().signal)).rejects.toThrow('identificar o estudo')
    await expect(readHospitalStudies([instance('1.2.3')], AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
  })
})
