import { describe, expect, it } from 'vitest'
import {
  embeddedImage, imageFileError, imageFormatError, imageSizeError,
  imageWidth, reportImageTypes, resizedWidth, transferredFiles,
} from './report-images'

describe('inserção de imagens no laudário', () => {
  it.each(reportImageTypes)('aceita %s com até 8 MB por arquivo', type => {
    expect(imageFileError({ type, size: 8 * 1024 * 1024 })).toBeNull()
    expect(imageFileError({ type, size: 8 * 1024 * 1024 + 1 })).toBe(imageSizeError)
    expect(imageFileError({ type, size: 0 })).toBeTruthy()
  })

  it('não trata PDFs, SVG ou DICOM como imagem do laudo', () => {
    for (const type of ['application/pdf', 'image/svg+xml', 'application/dicom']) {
      expect(imageFileError({ type, size: 1 })).toBe(imageFormatError)
    }
  })

  it('mantém a ordem dos arquivos e não duplica uma imagem que também aparece nos itens', () => {
    const first = new File(['a'], 'a.png', { type: 'image/png' })
    const second = new File(['b'], 'b.jpg', { type: 'image/jpeg' })
    const items = [{ kind: 'string' }, { kind: 'file', getAsFile: () => first }]
    expect(transferredFiles({ files: [first, second], items } as unknown as DataTransfer)).toEqual([first, second])
    expect(transferredFiles({ files: [], items } as unknown as DataTransfer)).toEqual([first])
    expect(transferredFiles({ files: [], items: [{ kind: 'string' }] } as unknown as DataTransfer)).toEqual([])
  })

  it('converte dados de imagem para o fluxo de upload e rejeita referências externas', async () => {
    const file = embeddedImage('data:image/png;base64,iVBORw0KGgo=')
    expect(file.type).toBe('image/png')
    expect(Array.from(new Uint8Array(await file.arrayBuffer()))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(() => embeddedImage('https://example.test/a.png')).toThrow(imageFormatError)
    expect(() => embeddedImage('data:image/svg+xml;base64,PHN2Zz4=')).toThrow(imageFormatError)
  })
})

describe('largura relativa à folha do laudo', () => {
  it('produz o mesmo tamanho ao redimensionar com zoom', () => {
    expect(resizedWidth(200, 500, 25)).toBe(50)
    expect(resizedWidth(300, 750, 37.5)).toBe(50)
    expect(resizedWidth(300, 500, -25)).toBe(50)
  })

  it('mantém a imagem dentro da página', () => {
    expect(imageWidth(128)).toBe(100)
    expect(imageWidth(0)).toBe(10)
    expect(resizedWidth(300, 600, -500)).toBe(10)
    expect(resizedWidth(300, 600, 900)).toBe(100)
  })
})
