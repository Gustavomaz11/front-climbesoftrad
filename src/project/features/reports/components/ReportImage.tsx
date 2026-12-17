import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { closeHistory } from '@tiptap/pm/history'
import { useRef, useState, type PointerEvent } from 'react'
import { imageWidth, resizedWidth } from '../report-images'

const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const

export function ReportImage({ node, selected, editor, updateAttributes }: NodeViewProps) {
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; width: number; height: number; page: number; corner: string } | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const stored = Number(node.attrs.widthPercent)
  const width = preview ?? (stored > 0 ? imageWidth(stored) : null)

  function startAdjustment() {
    // A quick resize must be undoable without deleting the newly inserted image.
    if (editor.isEditable) editor.view.dispatch(closeHistory(editor.state.tr))
  }

  function begin(event: PointerEvent<HTMLSpanElement>, corner: string) {
    if (!editor.isEditable || event.button !== 0 || !frame.current) return
    const { width, height } = frame.current.getBoundingClientRect()
    const page = frame.current.parentElement?.getBoundingClientRect().width
    if (!page || !height) return
    event.preventDefault()
    event.stopPropagation()
    startAdjustment()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, width, height, page, corner }
    setPreview(imageWidth(100 * width / page))
  }

  function resize(event: PointerEvent<HTMLSpanElement>, commit: boolean) {
    const start = drag.current
    if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const x = (event.clientX - start.x) * (start.corner.endsWith('right') ? 1 : -1)
    const y = (event.clientY - start.y) * (start.corner.startsWith('top') ? -1 : 1)
    const delta = Math.abs(x) >= Math.abs(y) ? x : y * start.width / (2 * start.height)
    const next = resizedWidth(start.width, start.page, delta)
    if (!commit) return setPreview(next)
    drag.current = null
    setPreview(null)
    if (editor.isEditable && delta !== 0) updateAttributes({ widthPercent: next, width: null, height: null })
  }

  return (
    <NodeViewWrapper className="report-image" contentEditable={false}>
      <div ref={frame} className="report-image-frame" data-active={selected || preview !== null}
        style={{ width: width ? width + '%' : 'fit-content' }}>
        <img src={node.attrs.src} alt={node.attrs.alt ?? ''} title={node.attrs.title}
          width={width ? undefined : node.attrs.width} data-drag-handle="" />
        {corners.map(corner => (
          <span key={corner} className="report-image-handle" data-corner={corner} aria-hidden="true"
            onPointerDown={event => begin(event, corner)}
            onPointerMove={event => resize(event, false)}
            onPointerUp={event => resize(event, true)}
            onLostPointerCapture={() => { drag.current = null; setPreview(null) }} />
        ))}
        <div className="report-image-controls">
          <label>Largura
            <input type="range" min={10} max={100} step={1} value={width ?? 100}
              onFocus={startAdjustment}
              aria-label="Largura da imagem no laudo" aria-valuetext={width ? width + '%' : 'Original'}
              onChange={event => {
                if (editor.isEditable) updateAttributes({ widthPercent: event.target.valueAsNumber, width: null, height: null })
              }} />
          </label>
          <span>{width ? width + '%' : 'Original'}</span>
        </div>
      </div>
    </NodeViewWrapper>
  )
}
