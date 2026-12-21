import type { PresentationSettings, ReportBand, ReportPdfLayout } from '../companies/company.types'

// A4 with 12 mm on either side. x and y are percentages of the free space
// after fitting the image, so no placement can crop the artwork.
export const printableWidthMm = 186
export const hasBandContent = (band: ReportBand) => Boolean(band.image || band.text.trim())

export function originalReportLayout(headerText = '', footerText = ''): ReportPdfLayout {
  return {
    header: { widthMm: printableWidthMm, heightMm: 30, text: headerText },
    footer: { widthMm: printableWidthMm, heightMm: 20, text: footerText },
  }
}

export function unitReportLayout({ unit, effective }: PresentationSettings) {
  return unit.presentation.reportLayout ?? originalReportLayout(effective.headerText, effective.footerText)
}

export function imageTravel(width: number, height: number, aspect: number, scale: number) {
  const fittedWidth = Math.min(width, height * aspect) * scale / 100
  return { x: width - fittedWidth, y: height - fittedWidth / aspect }
}

export function moveWithinBand(start: number, delta: number, space: number) {
  if (space < 1) return start
  return Math.min(100, Math.max(0, Math.round(start + delta / space * 100)))
}

export function reportPageSpacing(layout: ReportPdfLayout) {
  const offset = (band: ReportBand) => hasBandContent(band) ? band.heightMm + 5 : 0
  const top = offset(layout.header)
  const bottom = offset(layout.footer)
  return { top, bottom, maxImageHeight: Math.min(230, 260 - top - bottom) }
}
