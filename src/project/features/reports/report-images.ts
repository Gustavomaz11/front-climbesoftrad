export const reportImageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const byteLimit = 8 * 1024 * 1024
export const imageSizeError = 'Cada imagem pode ter até 8 MB.'
export const imageFormatError = 'Selecione imagens em PNG, JPEG, WebP ou GIF.'

export const imageFileError = (file: Pick<File, 'type' | 'size'>) => {
  if (!reportImageTypes.includes(file.type)) return imageFormatError
  if (!file.size) return 'A imagem está vazia. Selecione outro arquivo.'
  return file.size > byteLimit ? imageSizeError : null
}

// Use one representation only. Copied images often appear as both a file and HTML.
export function transferredFiles(transfer: DataTransfer): File[] {
  const files = Array.from(transfer.files)
  if (files.length) return files
  return Array.from(transfer.items ?? []).flatMap(item => {
    const file = item.kind === 'file' ? item.getAsFile() : null
    return file ? [file] : []
  })
}

// Some editors only put an embedded image in the HTML clipboard format.
export function embeddedImage(src: string) {
  const match = /^data:(image\/[\w+.-]+);base64,/i.exec(src)
  if (!match || !reportImageTypes.includes(match[1].toLowerCase())) throw new Error(imageFormatError)
  const type = match[1].toLowerCase()
  const encoded = src.slice(match[0].length).replace(/\s/g, '')
  if (encoded.length > Math.ceil(byteLimit / 3) * 4) throw new Error(imageSizeError)
  const binary = atob(encoded)
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  return new File([bytes], 'imagem-colada.' + type.slice(6), { type })
}

export const imageWidth = (value: number) => Math.min(100, Math.max(10, Math.round(value)))

// Coordinates are in viewport pixels, so the ratio also works with document zoom.
export function resizedWidth(original: number, pageWidth: number, delta: number) {
  return imageWidth(100 * (original + 2 * delta) / pageWidth)
}
