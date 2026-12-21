import type { ReactNode } from 'react'
import type { DocumentPresentation } from '../../companies/company.types'
import { reportPageSpacing } from '../report-layout'
import { ReportBandView } from './ReportBandView'

export function ReportPaper({ presentation, children }: { presentation: DocumentPresentation; children: ReactNode }) {
  const { reportLayout, headerText, footerText } = presentation
  const paper = 'report-document completed-report mx-auto min-h-[1120px] w-full max-w-[850px] bg-card px-6 py-10 shadow-sm sm:px-16 sm:py-14'
  if (!reportLayout) return (
    <article className={paper}>
      <p className="mb-6 whitespace-pre-line text-center font-semibold">{headerText}</p>
      {children}
      <p className="mt-8 whitespace-pre-line text-center text-xs text-muted-foreground">{footerText}</p>
    </article>
  )

  const { top, bottom, maxImageHeight } = reportPageSpacing(reportLayout)
  return (
    <article className={paper}>
      <style media="print">{`
        @page { size: A4; margin: 10mm 12mm; }
        .completed-report .ProseMirror img { max-height: ${maxImageHeight}mm; }
      `}</style>
      <ReportBandView side="header" band={reportLayout.header} />
      {/* Browsers repeat the table groups to reserve space on every page.
          The fixed artwork stays at the page edges even on a short last page. */}
      <table role="presentation" className="report-page-body">
        {top > 0 && <thead aria-hidden="true"><tr><td><div style={{ height: top + 'mm' }} /></td></tr></thead>}
        <tbody><tr><td>{children}</td></tr></tbody>
        {bottom > 0 && <tfoot aria-hidden="true"><tr><td><div style={{ height: bottom + 'mm' }} /></td></tr></tfoot>}
      </table>
      <ReportBandView side="footer" band={reportLayout.footer} />
    </article>
  )
}
