interface ReportAccess {
  permissions: string[]
  isAdmin?: boolean
  isPriorExam?: boolean
  hasSignedReport?: boolean
}

export function examReportAction({ permissions, isAdmin, isPriorExam, hasSignedReport }: ReportAccess) {
  if (!isAdmin && !permissions.includes('reports.view')) return null
  if (isPriorExam) return hasSignedReport ? 'Consultar laudo anterior' : null
  return 'Abrir laudário'
}
