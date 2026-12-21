import { useRef, type PointerEvent } from 'react'
import type { ReportBand, ReportBandImage, ReportPdfLayout } from '../../companies/company.types'
import { hasBandContent, imageTravel, moveWithinBand, printableWidthMm } from '../report-layout'
import './report-band.css'

interface Props {
  side: keyof ReportPdfLayout
  band: ReportBand
  placeholder?: string
  onMove?: (image: ReportBandImage) => void
}

export function ReportBandView({ side, band, placeholder, onMove }: Props) {
  const drag = useRef<{ left: number; top: number; x: number; y: number; space: { x: number; y: number } } | null>(null)
  const { image, widthMm, heightMm } = band
  if (!placeholder && !hasBandContent(band)) return null

  const start = (event: PointerEvent<HTMLDivElement>) => {
    const img = event.currentTarget.querySelector('img')
    if (!image || !onMove || !img?.naturalWidth || !event.isPrimary || event.button !== 0) return
    const { width, height } = event.currentTarget.getBoundingClientRect()
    drag.current = {
      left: event.clientX, top: event.clientY, x: image.x, y: image.y,
      space: imageTravel(width, height, img.naturalWidth / img.naturalHeight, image.scale),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const initial = drag.current
    if (!initial || !image || !onMove || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    onMove({
      ...image,
      x: moveWithinBand(initial.x, event.clientX - initial.left, initial.space.x),
      y: moveWithinBand(initial.y, event.clientY - initial.top, initial.space.y),
    })
  }

  return (
    <div className={`report-band report-band-${side}`}>
      <div className="report-band-frame" style={{
        width: `${widthMm / printableWidthMm * 100}%`,
        height: `${heightMm / printableWidthMm * 100}cqw`,
      }}>
        {image && (
          <div className="report-band-art" data-movable={Boolean(onMove)}
            onPointerDown={start} onPointerMove={move} onLostPointerCapture={() => { drag.current = null }}>
            <img src={image.dataUrl} alt={side === 'header' ? 'Imagem do cabeçalho' : 'Imagem do rodapé'}
              draggable={false} style={{
                width: image.scale + '%', height: image.scale + '%',
                left: image.x + '%', top: image.y + '%',
                transform: `translate(-${image.x}%, -${image.y}%)`,
                objectPosition: `${image.x}% ${image.y}%`,
              }} />
          </div>
        )}
        {band.text.trim() && <p>{band.text.trim()}</p>}
        {!hasBandContent(band) && placeholder && <span>{placeholder}</span>}
      </div>
    </div>
  )
}
