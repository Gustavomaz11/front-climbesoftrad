import { describe, expect, it } from 'vitest'
import { imageTravel, moveWithinBand, originalReportLayout, reportPageSpacing, unitReportLayout } from './report-layout'

describe('Report page layout', () => {
  it('opens the unit template or the original document text, ignoring the former shared template', () => {
    const company = { version: 7, presentation: { reportLayout: originalReportLayout('Geral', 'Antigo') } }
    const effective = { headerText: 'Nome da unidade', footerText: 'Contato', signatureText: 'Assinatura' }
    const unit = { version: 2, presentation: {} }
    expect(unitReportLayout({ company, effective, unit })).toEqual(originalReportLayout('Nome da unidade', 'Contato'))
    const reportLayout = originalReportLayout('Personalizado', '')
    expect(unitReportLayout({ company, effective, unit: { ...unit, presentation: { reportLayout } } })).toEqual(reportLayout)
    expect(originalReportLayout()).toMatchObject({ header: { text: '' }, footer: { text: '' } })
  })

  it('keeps portrait images and wide banners inside their own areas at any scale', () => {
    expect(imageTravel(180, 30, 0.5, 100)).toEqual({ x: 165, y: 0 })
    expect(imageTravel(180, 30, 9, 100)).toEqual({ x: 0, y: 10 })
    expect(imageTravel(180, 30, 9, 50)).toEqual({ x: 90, y: 20 })
    expect(moveWithinBand(50, -8, 20)).toBe(10)
    expect(moveWithinBand(50, 30, 20)).toBe(100)
    expect(moveWithinBand(50, -30, 20)).toBe(0)
    expect(moveWithinBand(50, 20, 0)).toBe(50)
  })

  it('reserves page margins for the actual content, ignoring empty bands', () => {
    const header = { text: '   ', widthMm: 186, heightMm: 30 }
    const footer = { ...header, text: 'Contato', heightMm: 18 }
    expect(reportPageSpacing({ header, footer })).toEqual({ top: 0, bottom: 23, maxImageHeight: 230 })
    const image = { dataUrl: 'data:image/png;base64,AAAA', x: 50, y: 50, scale: 80 }
    expect(reportPageSpacing({ header: { ...header, image }, footer }))
      .toEqual({ top: 35, bottom: 23, maxImageHeight: 202 })
  })
})
