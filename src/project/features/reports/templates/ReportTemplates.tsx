import type { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { BookOpenText, ChevronDown, Eye, Search, Star, X } from 'lucide-react'
import { memo, useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import type { ReportExamSummary } from '../report.types'
import { listTemplates, templateDocument, templates, type ReportTemplate } from './report-templates'

interface Props {
  exam: ReportExamSummary
  editor: Editor
  previewHost: HTMLElement
}

const wideScreen = () => window.matchMedia('(min-width: 1060px)').matches

function TemplateText({ item }: { item: ReportTemplate }) {
  return (
    <div className="report-template-text">
      {templateDocument(item).content?.map((paragraph, index) => (
        <p key={index} style={{ textAlign: paragraph.attrs?.textAlign }}>
          {paragraph.content?.map((node, line) => node.type === 'hardBreak' ? <br key={line} /> :
            node.marks ? <strong key={line}>{node.text}</strong> : node.text)}
        </p>
      ))}
    </div>
  )
}

interface ListProps {
  exam: ReportExamSummary
  query: string
  onPreview: (item: ReportTemplate | null) => void
  onChoose: (item: ReportTemplate, readFirst: boolean) => void
}

// Hovering a card should only update the paper, not render the entire catalog again.
const TemplateList = memo(function TemplateList({ exam, query, onPreview, onChoose }: ListProps) {
  const { recommended, others, phrases } = listTemplates(exam, query)
  const count = recommended.length + others.length + phrases.length
  const group = (label: string, items: ReportTemplate[], highlighted = false) => items.length > 0 && (
    <section className="report-template-group" data-recommended={highlighted || undefined} aria-label={label}>
      <h3>
        {highlighted && <Star size={13} fill="currentColor" aria-hidden="true" />}
        {label}
        <span>{items.length}</span>
      </h3>
      {items.map(item => (
        <div key={item.code} className="report-template-card"
          onPointerEnter={event => { if (event.pointerType === 'mouse' && wideScreen()) onPreview(item) }}
          onPointerLeave={() => onPreview(null)}
          onFocus={event => { if (event.target.matches(':focus-visible') && wideScreen()) onPreview(item) }}
          onBlur={() => onPreview(null)}>
          <button type="button" className="report-template-apply"
            onClick={event => onChoose(item, !wideScreen() ||
              ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch'))}>
            <span className="report-template-name">{item.title}</span>
            <span className="report-template-meta">
              {item.detail && <span>{item.detail}</span>}
              <span>{item.code}</span>
            </span>
          </button>
          <button type="button" className="report-template-read" title="Ler na íntegra"
            aria-label={'Ler ' + item.title + ' · ' + item.code} aria-haspopup="dialog"
            onClick={() => onChoose(item, true)}>
            <Eye size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </section>
  )

  return (
    <div className="report-template-list">
      <p className="sr-only" role="status">{count} resultados</p>
      {group('Para este exame', recommended, true)}
      {group(recommended.length ? 'Outros modelos' : 'Modelos', others)}
      {group('Frases de mamografia', phrases)}
      {!count && <p className="p-4 text-center text-sm text-muted-foreground">Nenhum modelo encontrado.</p>}
    </div>
  )
})

export default function ReportTemplates({ exam, editor, previewHost }: Props) {
  const [query, setQuery] = useState('')
  const [preview, setPreview] = useState<ReportTemplate | null>(null)
  const [selected, setSelected] = useState<ReportTemplate | null>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const dismiss = () => setPreview(null)
    window.addEventListener('keydown', dismiss)
    window.addEventListener('blur', dismiss)
    editor.on('update', dismiss)
    return () => {
      window.removeEventListener('keydown', dismiss)
      window.removeEventListener('blur', dismiss)
      editor.off('update', dismiss)
    }
  }, [editor])

  const apply = useCallback((item: ReportTemplate) => {
    if (editor.isDestroyed || !editor.isEditable) return
    const doc = templateDocument(item)
    // Keep this one undo step, even when applying just after typing.
    const chain = editor.chain().command(({ tr }) => { closeHistory(tr); return true })
    if (item.phraseTitle) {
      chain.insertContentAt(editor.state.selection.to, doc.content!).focus().run()
    } else {
      chain.setContent(doc).focus('start').run()
    }
    setPreview(null)
    setSelected(null)
    setExpanded(false)
  }, [editor])

  const choose = useCallback((item: ReportTemplate, readFirst: boolean) => {
    if (editor.isDestroyed || !editor.isEditable) return
    setPreview(null)
    if (readFirst || (!item.phraseTitle && !editor.isEmpty)) setSelected(item)
    else apply(item)
  }, [apply, editor])

  const replacing = selected && !selected.phraseTitle && !editor.isEmpty
  const title = <><BookOpenText size={17} aria-hidden="true" />Modelos de laudo<span>{templates.length}</span></>
  return (
    <aside className="report-editor-chrome report-templates border bg-card shadow-sm" aria-label="Modelos de laudo">
      <h2 className="report-template-title">{title}</h2>
      <button type="button" className="report-template-toggle" aria-expanded={expanded}
        aria-controls="report-template-body" onClick={() => setExpanded(open => !open)}>
        {title}<ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id="report-template-body" data-expanded={expanded}>
        <button type="button" className="sr-only focus:not-sr-only" onClick={() => editor.commands.focus()}>
          Pular para o laudo
        </button>
        <Input aria-label="Buscar modelos" placeholder="Buscar exame ou código" leftIcon={<Search size={15} />}
          value={query} onChange={event => setQuery(event.target.value)} className="text-[13px]"
          rightElement={query && <button type="button" aria-label="Limpar busca" className="grid size-7 place-items-center"
            onClick={() => setQuery('')}><X size={15} /></button>} />
        <TemplateList key={query} exam={exam} query={query} onPreview={setPreview} onChoose={choose} />
      </div>
      {preview && !selected && createPortal(<TemplateText item={preview} />, previewHost)}
      {selected && (
        <Modal open title={replacing ? 'Substituir o conteúdo do laudo?' : selected.title}
          description={replacing ? 'O modelo substituirá todo o texto e as imagens do rascunho atual.' : selected.code}
          onClose={() => setSelected(null)}
          footer={<>
            <Button variant="outline" onClick={() => setSelected(null)}>Cancelar</Button>
            <Button onClick={() => apply(selected)}>
              {replacing ? 'Substituir conteúdo' : selected.phraseTitle ? 'Inserir frase' : 'Aplicar modelo'}
            </Button>
          </>}>
          <TemplateText item={selected} />
        </Modal>
      )}
    </aside>
  )
}
