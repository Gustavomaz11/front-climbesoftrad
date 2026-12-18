import { getSchema } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { reportDraftExtensions } from '../report-editor.extensions'
import { listTemplates, templateDocument, templates } from './report-templates'

const exam = { modality: 'DX', studyDescription: 'TORAX' }
const codes = (modality: string, studyDescription: string) =>
  listTemplates({ modality, studyDescription }, '').recommended.map(item => item.code)

describe('report templates', () => {
  it('keeps all four chest X-ray variants first, without promoting CT, MR or rib studies', () => {
    for (const modality of ['DX', 'CR', 'RX']) {
      expect(codes(modality, 'Radiografia do tórax')).toEqual(['RXTORAX', 'RXTORAXPA', 'RXTORAXAP', 'RXTORAXID'])
    }
    expect(codes('DX', 'TORAX AP')[0]).toBe('RXTORAXAP')
    expect(codes('CT', 'Tórax com contraste')[0]).toBe('TCTORAXCC')
    expect(codes('CT', 'Tórax sem contraste')).not.toContain('TCTORAXCC')
    expect(codes('CT', 'Abdome total')).toContain('TCABTSC')
    expect(codes('TC', 'Abdome superior e pelve')).toContain('TCABTCC')
    expect(codes('MR', 'TORAX')).toEqual(['RMTORAXSC', 'RMTORAXCC'])
    expect(codes('US', 'TORAX')).toEqual(['USTORAX'])
  })

  it('distinguishes side, whole words and unknown studies', () => {
    expect(codes('DX', 'PÉ ESQ.')).toEqual(['RXPEE'])
    expect(codes('RX', 'RX joelho direito AP e perfil')).toContain('RXJOELHOD')
    expect(codes('RX', 'RX joelho direito AP e perfil')).not.toContain('RXJOELHOE')
    expect(codes('CT', 'Coluna lombar')).not.toContain('TCCOLUNAC')
    expect(codes('CT', 'Sem descrição')).toEqual([])
    expect(codes('DX', '')).toEqual([])
    expect(codes('XX', 'TORAX')).toEqual([])
  })

  it('keeps other studies searchable by code and title without accents', () => {
    const byCode = listTemplates(exam, '  tccraniosc ')
    expect(byCode.recommended).toEqual([])
    expect(byCode.others.map(item => item.code)).toEqual(['TCCRANIOSC'])
    expect(listTemplates(exam, 'torax radiografia').recommended).toHaveLength(4)
    expect(listTemplates(exam, 'DX tórax').recommended).toHaveLength(4)
    expect(listTemplates(exam, 'CT abdome total').others.map(item => item.code)).toContain('TCABTCC')
    expect(listTemplates(exam, 'nodulo').phrases.map(item => item.code)).toContain('nodmm')
    expect(listTemplates(exam, 'inexistente')).toEqual({ recommended: [], others: [], phrases: [] })
  })

  it('keeps the supplied paragraphs, breaks, fields and labels as editable text', () => {
    const { recommended, phrases } = listTemplates(exam, '')
    const doc = templateDocument(recommended[0])
    expect(doc.content?.[0].content?.[0].marks).toEqual([{ type: 'bold' }])
    expect(doc.content?.[1].content).toEqual([
      { type: 'text', text: 'Incidências:', marks: [{ type: 'bold' }] },
      { type: 'hardBreak' },
      { type: 'text', text: 'PA e perfil.' },
    ])
    expect(doc.content?.at(-1)?.content?.at(-1)?.text).toBe('Exame sem alterações significativas.')
    expect(templateDocument(phrases[0]).content?.[0].content?.[0].text).toContain('medindo _ cm')
  })

  it('keeps titles centered and the body and standalone phrases justified after saving', () => {
    const schema = getSchema(reportDraftExtensions)
    for (const item of templates) {
      const saved = schema.nodeFromJSON(templateDocument(item)).toJSON()
      const alignments = saved.content.map(paragraph => paragraph.attrs.textAlign)
      expect(alignments, item.code).toEqual(item.paragraphs.map((_, index) =>
        index === 0 && !item.phraseTitle ? 'center' : 'justify'))
    }
  })

  it('loads the whole catalog into the draft schema without leaking codes or mixing separate exams', () => {
    const schema = getSchema(reportDraftExtensions)
    const { recommended, others, phrases } = listTemplates(exam, '')
    expect(phrases).toHaveLength(10)
    expect([...recommended, ...others, ...phrases]).toHaveLength(392)
    expect(new Set(templates.map(item => item.code)).size).toBe(392)
    expect(templates.some(item => item.code === 'COMPMAGB1')).toBe(false)
    expect(templates.find(item => item.code === 'USDCV')?.paragraphs.join(' ')).not.toContain('DOPPLER DA AORTA')
    expect(templates.find(item => item.code === 'USDAORTAAR')?.title).toContain('aorta')
    for (const item of templates) {
      const doc = schema.nodeFromJSON(templateDocument(item))
      doc.check()
      expect(doc.textContent).not.toContain('#####')
      expect(doc.textContent).toBe(item.paragraphs.join('').replaceAll('\n', ''))
    }
  })
})
