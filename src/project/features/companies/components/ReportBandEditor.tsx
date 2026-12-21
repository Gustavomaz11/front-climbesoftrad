import { useRef, useState } from 'react'
import { ImagePlus, RotateCcw, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { printableWidthMm } from '../../reports/report-layout'
import type { ReportBand, ReportPdfLayout } from '../company.types'

const types = ['image/png', 'image/jpeg', 'image/webp']
const defaultPlacement = { scale: 80, x: 50, y: 50 }

async function readArtwork(file: File) {
  if (!types.includes(file.type) || !file.size || file.size > 2 * 1024 * 1024) {
    throw new Error('Selecione uma imagem PNG, JPEG ou WebP de até 2 MB.')
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })
  const image = new Image()
  image.src = dataUrl
  await image.decode().catch(() => { throw new Error('Não foi possível abrir a imagem. Confira o arquivo.') })
  if (image.naturalWidth * image.naturalHeight > 16_000_000) {
    throw new Error('Escolha uma imagem de até 16 megapixels.')
  }
  return dataUrl
}

function Adjustment({ label, min = 0, max = 100, value, onChange, unit = '%' }: {
  label: string
  min?: number
  max?: number
  value: number
  onChange: (value: number) => void
  unit?: 'mm' | '%'
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between gap-2 text-sm">
        {label}
        <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium tabular-nums">{value}{unit === 'mm' ? ' mm' : '%'}</span>
      </span>
      <input type="range" aria-label={label} aria-valuetext={value + ' ' + unit}
        className="block h-4 w-full cursor-pointer accent-primary disabled:cursor-default"
        min={min} max={max} value={value} onChange={event => onChange(event.target.valueAsNumber)} />
    </label>
  )
}

interface Props {
  side: keyof ReportPdfLayout
  band: ReportBand
  disabled: boolean
  onChange: (value: ReportBand) => void
  onReading: (value: boolean) => void
}

export function ReportBandEditor({ side, band, disabled, onChange, onReading }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const title = side === 'header' ? 'cabeçalho' : 'rodapé'
  const { image } = band
  const choose = async (file: File) => {
    setError('')
    onReading(true)
    try {
      const dataUrl = await readArtwork(file)
      onChange({ ...band, image: { dataUrl, ...defaultPlacement } })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Confira a imagem selecionada.')
    } finally {
      onReading(false)
    }
  }

  return (
    <fieldset className="min-w-0 space-y-5 disabled:opacity-70" disabled={disabled}>
      <legend className="sr-only">Personalizar {title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Adjustment label="Largura da área" unit="mm" min={60} max={printableWidthMm}
          value={band.widthMm} onChange={widthMm => onChange({ ...band, widthMm })} />
        <Adjustment label="Altura da área" unit="mm" min={12} max={60}
          value={band.heightMm} onChange={heightMm => onChange({ ...band, heightMm })} />
      </div>
      <label className="block space-y-2 text-sm font-medium">
        <span>Texto do {title} <span className="font-normal text-muted-foreground">(opcional)</span></span>
        <Textarea className="max-h-32 min-h-16 resize-y font-normal" rows={2}
          placeholder={side === 'header' ? 'Nome da clínica ou serviço' : 'Endereço, telefone ou site'}
          value={band.text} maxLength={500} onChange={event => onChange({ ...band, text: event.target.value })} />
      </label>
      <div className="space-y-2">
        <p className="text-sm font-medium">Imagem do {title}</p>
        <input type="file" className="hidden" ref={fileInput} aria-label={'Selecionar imagem do ' + title}
          accept={types.join(',')} onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void choose(file)
          }} />
        {image ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border p-2.5">
            <img className="mr-auto h-11 w-24 rounded bg-white object-contain p-1" alt="" src={image.dataUrl} />
            <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}><Upload />Trocar</Button>
            <Button variant="ghost" size="sm" className="text-destructive" onClick={() => {
              setError('')
              onChange({ ...band, image: undefined })
            }}><Trash2 />Remover</Button>
          </div>
        ) : (
          <button type="button" className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-muted-foreground/40 bg-muted/20 px-3 py-6 text-sm font-medium transition-colors enabled:hover:border-primary enabled:hover:bg-muted/50"
            onClick={() => fileInput.current?.click()}>
            <ImagePlus className="mb-1 size-6 text-primary" />
            Adicionar imagem
            <span className="text-xs font-normal text-muted-foreground">PNG, JPEG ou WebP de até 2 MB</span>
          </button>
        )}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      </div>
      {image && (
        <div className="space-y-4 border-t pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Ajustar imagem</h2>
            <Button variant="ghost" size="sm" onClick={() => onChange({ ...band, image: { ...image, ...defaultPlacement } })}>
              <RotateCcw />Redefinir
            </Button>
          </div>
          <Adjustment label="Tamanho da imagem" min={10} value={image.scale}
            onChange={scale => onChange({ ...band, image: { ...image, scale } })} />
          <Adjustment label="Posição vertical" value={image.y}
            onChange={y => onChange({ ...band, image: { ...image, y } })} />
          <Adjustment label="Posição horizontal" value={image.x}
            onChange={x => onChange({ ...band, image: { ...image, x } })} />
          <p className="text-xs leading-5 text-muted-foreground">
            Arraste a imagem na prévia ou use os controles. {image.scale === 100
              ? 'Reduza o tamanho para liberar espaço nas duas direções.'
              : 'A posição vertical vai de 0% no topo a 100% na base.'}
          </p>
        </div>
      )}
    </fieldset>
  )
}
