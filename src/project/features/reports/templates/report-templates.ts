import type { JSONContent } from '@tiptap/core'
import type { ReportExamSummary } from '../report.types'
import catalog from './catalog.json'

type Exam = Pick<ReportExamSummary, 'modality' | 'studyDescription'>

interface Entry {
  code: string
  modality: string
  paragraphs: string[]
  phraseTitle?: string
}

const normalize = (text: string) => (text ?? '').normalize('NFD').replace(/\p{M}/gu, '')
  .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()

// DICOM modality codes and the abbreviations used in the supplied Portuguese catalog.
const modalities: Record<string, string> = {
  DX: 'RX', CR: 'RX', DR: 'RX', RX: 'RX', 'RAIO X': 'RX', 'RAIOS X': 'RX', RADIOGRAFIA: 'RX',
  CT: 'TC', TC: 'TC', TOMOGRAFIA: 'TC', 'TOMOGRAFIA COMPUTADORIZADA': 'TC',
  MR: 'RM', RM: 'RM', RNM: 'RM', MRI: 'RM', 'RESSONANCIA MAGNETICA': 'RM',
  US: 'US', USG: 'US', ULTRASSOM: 'US', ULTRASSONOGRAFIA: 'US', MG: 'MG', MMG: 'MG', MAMOGRAFIA: 'MG',
}

const titleOverrides: Record<string, string> = {
  RXOSTEOSS: 'Radiografia de controle de osteossíntese',
  TCMSK: 'Tomografia musculoesquelética',
  RMMSK: 'Ressonância magnética musculoesquelética',
}
const synonyms: Record<string, string> = {
  CHEST: 'TORAX', HEAD: 'CRANIO', ABDOMEN: 'ABDOME',
  KNEE: 'JOELHO', SHOULDER: 'OMBRO', HAND: 'MAO', FOOT: 'PE', WRIST: 'PUNHO', ANKLE: 'TORNOZELO',
  MAMARIA: 'MAMA', MAMAS: 'MAMA', MAMOGRAFIA: 'MAMA', MAMOGRAFICA: 'MAMA',
  DIREITA: 'DIREITO', DIR: 'DIREITO', RIGHT: 'DIREITO', D: 'DIREITO',
  ESQUERDA: 'ESQUERDO', ESQ: 'ESQUERDO', LEFT: 'ESQUERDO',
}
const generic = new Set([
  'DA', 'DAS', 'DO', 'DOS', 'DE', 'A', 'O', 'E', 'EM', 'COM', 'SEM', 'PARA', 'EXAME', 'ESTUDO', 'AVALIACAO',
  'RADIOGRAFIA', 'RADIOGRAFICO', 'TOMOGRAFIA', 'COMPUTADORIZADA', 'RESSONANCIA', 'MAGNETICA',
  'ULTRASSONOGRAFIA', 'DIGITAL', 'BILATERAL', 'DIREITO', 'ESQUERDO',
])

function region(text: string, modality: string) {
  const normalized = normalize(text)
  const anatomicalName = modality === 'TC'
    ? normalized.replace(/\bABDOME[N]? (SUPERIOR )?E (DA )?PELVE\b/, 'ABDOME TOTAL')
    : normalized
  const words = anatomicalName.split(' ').map(word => synonyms[word] ?? word)
  const side = words.find(word => word === 'DIREITO' || word === 'ESQUERDO')
  return {
    terms: words.filter(word => word && !generic.has(word)),
    side: side ?? (words.at(-1) === 'E' ? 'ESQUERDO' : undefined),
  }
}

function describe(entry: Entry) {
  const heading = entry.paragraphs[0].split('\n')[0].replace(/_+/g, '').trim()
  const title = entry.phraseTitle ?? titleOverrides[entry.code] ??
    (heading === 'FAST' ? heading : heading[0] + heading.slice(1).toLowerCase())
  const incidence = entry.paragraphs[1]?.match(/^Incidências?:\n([^\n]{1,36})\.?$/i)?.[1]?.replace(/\.$/, '')
  const technique = entry.paragraphs.find(p => /^Técnica:/i.test(p))
  const contrast = technique?.match(/\b(sem|com) o uso d[eo] meio de contraste/i)?.[1]?.toLowerCase()
  const detail = incidence ?? (contrast === 'sem' ? 'Sem contraste' : contrast === 'com' ? 'Com contraste' : '')
  const { terms, side } = region(title, entry.modality)
  const search = normalize([entry.modality, entry.code, title, detail, ...terms, entry.phraseTitle && 'mamografia'].join(' '))
  return { ...entry, title, detail, search, terms, side, contrast }
}

export type ReportTemplate = ReturnType<typeof describe>
export const templates = catalog.map(describe)

export function listTemplates(exam: Exam, query: string) {
  const modality = modalities[normalize(exam.modality)]
  const study = region(exam.studyDescription, modality)
  const description = ' ' + normalize(exam.studyDescription) + ' '
  const contrast = description.match(/ (COM|SEM) CONTRASTE /)?.[1].toLowerCase()
  const keywords = normalize(query).split(' ').map(word => modalities[word] ?? word)
  const recommended: ReportTemplate[] = []
  const others: ReportTemplate[] = []
  const phrases: ReportTemplate[] = []

  for (const item of templates) {
    if (!keywords.every(word => item.search.includes(word))) continue
    if (item.phraseTitle) {
      phrases.push(item)
    } else if (item.modality === modality && item.terms.length &&
      (item.terms.every(term => study.terms.includes(term)) || study.terms.includes(normalize(item.code))) &&
      (!study.side || !item.side || study.side === item.side) &&
      (!contrast || !item.contrast || contrast === item.contrast)) {
      recommended.push(item)
    } else {
      others.push(item)
    }
  }
  // Stable ordering keeps the original variants together when the study gives no more detail.
  const priority = (item: ReportTemplate) => item.terms.length + Number(item.side === study.side) +
    (item.detail && description.includes(' ' + normalize(item.detail) + ' ') ? 2 : 0)
  recommended.sort((a, b) => priority(b) - priority(a))
  others.sort((a, b) => Number(b.modality === modality) - Number(a.modality === modality))
  return { recommended, others, phrases }
}

// Both the preview and the editor use these same text nodes. Never parse source text as HTML.
export function templateDocument(item: ReportTemplate): JSONContent {
  return {
    type: 'doc',
    content: item.paragraphs.map((paragraph, index) => {
      const heading = !item.phraseTitle && index === 0
      const content: JSONContent[] = []
      for (const line of paragraph.split('\n')) {
        if (content.length) content.push({ type: 'hardBreak' })
        const bold = heading || (line.endsWith(':') && line.length < 60)
        content.push({ type: 'text', text: line, ...(bold && { marks: [{ type: 'bold' }] }) })
      }
      return { type: 'paragraph', attrs: { textAlign: heading ? 'center' : 'justify' }, content }
    }),
  }
}
