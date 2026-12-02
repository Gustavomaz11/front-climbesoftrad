import { BlobReader, BlobWriter, ZipWriter } from '@zip.js/zip.js'
import { describe, expect, it, vi } from 'vitest'
import { maxDicomBytes, prepareDicomFiles } from './prepare-dicom-files'

function image(value: number) {
  return new Blob([new Uint8Array(128), 'DICM', new Uint8Array([value])])
}

type Member = [string, Blob | null]
async function archive(entries: Member[], level = 6, password?: string) {
  const zip = new ZipWriter(new BlobWriter(), { useWebWorkers: false, level, password, lastModDate: new Date('2025-01-01T12:00:00Z') })
  for (const [name, blob] of entries) {
    if (blob) await zip.add(name, new BlobReader(blob))
    else await zip.add(name, undefined, { directory: true })
  }
  return new File([await zip.close()], 'exames.ZIP', { lastModified: 1234000 })
}

const options = () => ({ instanceLimit: maxDicomBytes, signal: new AbortController().signal })

describe('preparação local de DICOM', () => {
  it.each([0, 6])('lê ZIP de nível %i, preservando as imagens, a ordem e os nomes repetidos em subpastas', async level => {
    const zip = await archive([
      ['serie1/', null], ['serie1/img.dcm', image(1)], ['serie2/img.dcm', image(2)],
      ['serie2/00003', image(3)], ['DICOMDIR', image(4)], ['instrucoes.txt', new Blob(['manual'])],
      ['__MACOSX/serie2/._img.dcm', new Blob(['resource fork'])],
    ], level)
    const raw = new File([image(0)], 'original.dcm')
    const result = await prepareDicomFiles([raw, zip], options())
    expect(result).toMatchObject({ zipCount: 1, ignored: 3 })
    expect(result.files[0]).toBe(raw)
    expect(result.files.map(file => file.name)).toEqual(['original.dcm', 'img.dcm', 'img.dcm', '00003'])
    for (const [index, file] of result.files.entries()) {
      expect(await file.arrayBuffer()).toEqual(await image(index).arrayBuffer())
      if (index) {
        expect(file.type).toBe('application/dicom')
        expect(file.lastModified).toBe(Date.parse('2025-01-01T12:00:00Z'))
        expect(result.archiveChecksums.get(file)).toEqual(expect.any(Number))
      }
    }
  })

  it('não libera uma seleção parcial se um ZIP estiver vazio de imagens, truncado ou protegido por senha', async () => {
    const raw = new File([image(0)], 'direto.dcm')
    const empty = await archive([['DICOMDIR', image(1)], ['manual.pdf', new Blob(['PDF'])]])
    await expect(prepareDicomFiles([raw, empty], options())).rejects.toThrow('Nenhum arquivo DICOM')
    await expect(prepareDicomFiles([raw, new File([empty.slice(0, 30)], 'teste.zip')], options())).rejects.toThrow('ler o ZIP')
    const locked = await archive([['img.dcm', image(2)]], 6, 'senha-de-teste')
    await expect(prepareDicomFiles([locked], options())).rejects.toThrow('senha')
  })

  it('verifica a integridade dos bytes e o limite da API por instância', async () => {
    const zip = await archive([['img.dcm', image(1)]], 0)
    await expect(prepareDicomFiles([zip], { ...options(), instanceLimit: 132 })).rejects.toThrow('limite')
    const bytes = new Uint8Array(await zip.arrayBuffer())
    const signature = bytes.findIndex((_, index) => bytes[index] === 68 && bytes[index + 1] === 73 && bytes[index + 2] === 67 && bytes[index + 3] === 77)
    expect(signature).toBeGreaterThan(0)
    bytes[signature + 4] ^= 1
    await expect(prepareDicomFiles([new File([bytes], 'teste.zip')], options())).rejects.toThrow('ler o ZIP')
  })

  it('permite cancelar a leitura e selecionar o mesmo ZIP novamente', async () => {
    const zip = await archive([['a.dcm', image(1)], ['b.dcm', image(2)]])
    const controller = new AbortController()
    await expect(prepareDicomFiles([zip], {
      ...options(), signal: controller.signal, onZipProgress: done => { if (done === 1) controller.abort() },
    })).rejects.toMatchObject({ name: 'AbortError' })
    expect((await prepareDicomFiles([zip], options())).files).toHaveLength(2)
  })

  it('lê uma vez o arquivo de origem antes de buscar as imagens nas subpastas de um ZIP pequeno', async () => {
    const zip = await archive([['serie/a.dcm', image(1)], ['serie/b.dcm', image(2)]])
    const stream = vi.spyOn(zip, 'stream')
    const slice = vi.spyOn(zip, 'slice')
    expect((await prepareDicomFiles([zip], options())).files).toHaveLength(2)
    expect(stream).toHaveBeenCalledTimes(1)
    expect(slice).not.toHaveBeenCalled()
  })
})
