import type { Editor, JSONContent } from '@tiptap/core'
import type { Transaction } from '@tiptap/pm/state'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { HttpResponseError } from '../auth/auth-http-client'
import { uploadReportImage } from './report-api'
import { embeddedImage, imageFileError, imageFormatError, imageSizeError, transferredFiles } from './report-images'

function uploadError(error: unknown) {
  if (error instanceof HttpResponseError) {
    if (error.status === 413) return imageSizeError
    if (error.status === 400) return 'Imagem inválida. ' + imageFormatError
    if (error.status === 403 || error.status === 409) return 'Confira sua permissão e se a sessão de edição continua ativa.'
  }
  return 'Não foi possível enviar a imagem. Confira a conexão e tente novamente.'
}

export function useReportImages(editor: Editor | null, examId: string, clientId: string, enabled: boolean) {
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => { pending.current?.abort() }, [editor, examId, clientId, enabled])

  const insert = useCallback(async (files: File[], dropPosition?: number) => {
    if (!files.length || !editor || !enabled || !editor.isEditable) return
    if (pending.current) return setError('Aguarde o envio atual antes de inserir outra imagem.')
    const invalid = files.map(imageFileError).find(Boolean)
    if (invalid) return setError(invalid)

    const controller = new AbortController()
    pending.current = controller
    setUploading(true)
    setError('')

    // Keep the original insertion point even if the doctor types during the upload.
    let position = dropPosition ?? editor.state.selection.to
    let moved = false
    const track = ({ transaction }: { transaction: Transaction }) => {
      position = transaction.mapping.map(position, -1)
      if (transaction.docChanged || transaction.selectionSet) moved = true
    }
    editor.on('transaction', track)
    const images: JSONContent[] = []
    try {
      for (const file of files) {
        try {
          const image = await uploadReportImage(examId, file, clientId, controller.signal)
          images.push({ type: 'image', attrs: {
            src: image.url, storageKey: image.storageKey, alt: file.name, widthPercent: 60,
          } })
        } catch (failure) {
          if (!controller.signal.aborted) {
            const progress = files.length > 1 ? `O laudo recebeu ${images.length} de ${files.length} imagens. ` : ''
            setError(progress + uploadError(failure))
          }
          break
        }
      }
      if (controller.signal.aborted || editor.isDestroyed || !editor.isEditable || !images.length) return
      const inserted = editor.commands.insertContentAt(position, images, { updateSelection: !moved })
      if (!inserted) setError('Posicione o cursor no texto do laudo e tente inserir a imagem novamente.')
      else if (!moved) editor.commands.focus()
    } finally {
      editor.off('transaction', track)
      pending.current = null
      setUploading(false)
    }
  }, [editor, enabled, examId, clientId])

  const transfer = useCallback((event: ClipboardEvent | globalThis.DragEvent, data: DataTransfer, position?: number) => {
    const files = transferredFiles(data)
    const html = files.length ? '' : data.getData('text/html')
    if (!files.length && !/<img\b/i.test(html)) return
    if (!files.length && enabled && editor) {
      // Inspect inert markup without loading any external images.
      const template = document.createElement('template')
      template.innerHTML = html
      const images = Array.from(template.content.querySelectorAll('img'))
      if (!images.length) return
      const local = new Map<string, string>()
      editor.state.doc.descendants(node => {
        if (node.type.name === 'image') local.set(node.attrs.storageKey, node.attrs.src)
      })
      // A copy within this same report can keep its stored image and size.
      if (images.every(img => img.dataset.storageKey && local.get(img.dataset.storageKey) === img.getAttribute('src'))) return
      if (images.every(img => img.getAttribute('src')?.startsWith('data:image/'))) {
        try {
          files.push(...images.map(img => embeddedImage(img.getAttribute('src')!)))
        } catch (failure) {
          event.preventDefault()
          event.stopPropagation()
          setError(failure instanceof Error && failure.message === imageSizeError ? imageSizeError : imageFormatError)
          return
        }
      }
    }
    event.preventDefault()
    event.stopPropagation()
    if (!enabled) return setError('É preciso ter permissão de envio e estar editando o laudo para inserir imagens.')
    if (!files.length) return setError('Copie a imagem em vez do link ou arraste o arquivo para o laudo.')
    void insert(files, position)
  }, [editor, enabled, insert])

  useEffect(() => {
    if (!editor) return
    const paste = (event: ClipboardEvent) => {
      if (!event.clipboardData || event.defaultPrevented || editor.isDestroyed) return
      const target = event.target
      if (target instanceof Element && target !== document.body &&
        (!target.closest('[data-report-editor]') || target.closest('textarea, input, [role="dialog"]'))) return
      transfer(event, event.clipboardData)
    }
    window.addEventListener('paste', paste, true)
    return () => window.removeEventListener('paste', paste, true)
  }, [editor, transfer])

  const dropHandlers = {
    onDragOverCapture(event: DragEvent<HTMLElement>) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = enabled ? 'copy' : 'none'
      setDragging(enabled)
    },
    onDragLeaveCapture(event: DragEvent<HTMLElement>) {
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false)
    },
    onDropCapture(event: DragEvent<HTMLElement>) {
      setDragging(false)
      if (!editor || editor.isDestroyed || editor.view.dragging) return
      const position = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
      transfer(event.nativeEvent, event.dataTransfer, position)
    },
  }
  return { error, clearError: () => setError(''), uploading, dragging, insert, dropHandlers }
}
