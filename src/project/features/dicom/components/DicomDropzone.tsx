import { useId, useRef, useState, type DragEvent } from 'react'
import { CloudUpload, FolderOpen, LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  hospitalIntake: boolean
  disabled: boolean
  reading: string
  onFiles: (files: File[]) => void
}

export function DicomDropzone({ hospitalIntake, disabled, reading, onFiles }: Props) {
  const id = useId()
  const depth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const supportsFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  const title = reading ? 'Preparando os exames…'
    : disabled ? hospitalIntake ? 'Recebendo os arquivos no hospital…' : 'Enviando os exames…'
    : dragging ? 'Solte os exames para adicioná-los'
    : 'Arraste e solte seus exames aqui'
  return (
    <div
      onDragEnter={event => {
        if (!supportsFiles(event)) return
        event.preventDefault()
        depth.current++
        if (!disabled) setDragging(true)
      }}
      onDragOver={event => {
        if (!supportsFiles(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1)
        if (!depth.current) setDragging(false)
      }}
      onDrop={event => {
        if (!supportsFiles(event)) return
        event.preventDefault()
        depth.current = 0
        setDragging(false)
        const files = Array.from(event.dataTransfer.files)
        if (!disabled && files.length) onFiles(files)
      }}
    >
      <input
        id={id} type="file" multiple className="peer sr-only" disabled={disabled}
        aria-label="Selecionar arquivos para upload" aria-describedby={id + '-formats'}
        accept={['.dcm', '.dicom', '.ima', 'application/dicom', '.zip', 'application/zip', 'application/x-zip-compressed', ...(hospitalIntake ? ['.csrlote'] : [])].join(',')}
        onChange={event => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
      <label htmlFor={id} className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors',
        'border-teal-600/55 bg-teal-50/60 dark:border-teal-400/45 dark:bg-teal-400/5',
        'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-600 dark:peer-focus-visible:outline-teal-400',
        disabled ? 'cursor-wait' : 'cursor-pointer hover:border-teal-600 hover:bg-teal-50 dark:hover:border-teal-400 dark:hover:bg-teal-400/10',
        dragging && !disabled && 'border-solid border-teal-600 bg-teal-100 dark:border-teal-300 dark:bg-teal-400/15',
      )}>
        <span className="grid size-11 place-items-center rounded-full bg-teal-100 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
          {reading ? <LoaderCircle aria-hidden="true" className="size-6 animate-spin" /> : <CloudUpload aria-hidden="true" className="size-6" />}
        </span>
        <span className="text-base font-semibold">{title}</span>
        <span id={id + '-formats'} className="text-xs text-muted-foreground">
          DICOM (.dcm) · ZIP com arquivos DICOM (.zip){hospitalIntake && ' · Lote do Router (.csrlote)'}
        </span>
        <span className={cn('mt-1 inline-flex items-center gap-2 rounded-md border border-teal-700/40 bg-background px-3.5 py-2 text-sm font-semibold text-teal-800 shadow-xs dark:border-teal-400/40 dark:text-teal-300', disabled && 'opacity-50')}>
          <FolderOpen aria-hidden="true" className="size-4" />Selecionar arquivos
        </span>
      </label>
    </div>
  )
}
