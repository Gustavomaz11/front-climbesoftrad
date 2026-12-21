import { useLayoutEffect, useRef } from 'react'
import { Eye, Signature } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ReportBandView } from '../../reports/components/ReportBandView'
import { hasBandContent, printableWidthMm } from '../../reports/report-layout'
import type { ReportPdfLayout } from '../company.types'
import './report-layout-preview.css'

type Side = keyof ReportPdfLayout
interface Props {
  layout: ReportPdfLayout
  selected: Side
  onSelect: (side: Side) => void
  onChange?: (layout: ReportPdfLayout) => void
  onOverflow: (side: Side | null) => void
}

export function ReportLayoutPreview({ layout, selected, onSelect, onChange, onOverflow }: Props) {
  const paper = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const page = paper.current
    if (!page) return
    const measure = () => {
      for (const side of ['header', 'footer'] as const) {
        const area = page.querySelector(`.report-band-${side}`)!
        const frame = area.querySelector('.report-band-frame')!
        const text = frame.querySelector('p')
        if (!text) continue
        // Keep room for at least 5 mm of artwork plus the text gap.
        const minimum = layout[side].image ? 6.5 : 0
        const textHeight = text.getBoundingClientRect().height * printableWidthMm / area.getBoundingClientRect().width
        if (textHeight + minimum > layout[side].heightMm) return onOverflow(side)
      }
      onOverflow(null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(page)
    return () => observer.disconnect()
  }, [layout, onOverflow])

  const renderBand = (side: Side, label: string) => (
    <div className="layout-guide" data-selected={side === selected} data-empty={!hasBandContent(layout[side])}
      onPointerDown={() => onSelect(side)}>
      <ReportBandView side={side} band={layout[side]} placeholder={label}
        onMove={onChange && (image => onChange({ ...layout, [side]: { ...layout[side], image } }))} />
    </div>
  )
  return (
    <Card className="min-w-0 gap-0 overflow-hidden py-0 lg:sticky lg:top-20">
      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-4">
        <Eye className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Prévia do laudo</h2>
        <span className="ml-auto text-xs text-muted-foreground">A4 · 210 × 297 mm</span>
      </div>
      <div className="layout-preview bg-muted/50 px-4 py-5">
        <div className="layout-paper" ref={paper}>
          {renderBand('header', 'Cabeçalho')}
          <div className="layout-sample" aria-hidden="true">
            <div>
              <strong>Paciente de exemplo</strong>
              <p>RX · Radiografia de tórax</p>
              <p>Hospital de origem</p>
            </div>
            <h3>Laudo</h3>
            {[100, 92, 96, 66].map(width => <i key={width} style={{ width: width + '%' }} />)}
            <h3>Conclusão</h3>
            <i /><i style={{ width: '58%' }} />
            <div className="layout-signer">
              <Signature aria-hidden="true" strokeWidth={1.2} />
              <b>Médico responsável</b>
              <p>CRM 00000</p>
            </div>
          </div>
          {renderBand('footer', 'Rodapé')}
        </div>
      </div>
    </Card>
  )
}
