import type { PortalKind } from '../auth/portal-access'

export interface WorkspaceSelection {
  companyId: string | null
  unitId: string | null
}
export interface AccessibleCompany {
  allowedPortals?: PortalKind[]
  id: string
  name: string
  membershipId: string | null
  allUnits: boolean
  accessRole: { id: string; code: string; name: string }
  units: Array<{ id: string; name: string; active: boolean }>
}
export interface ActiveCompany {
  id: string
  name: string
  membershipId: string | null
  allUnits: boolean
  unitIds: string[]
  selectedUnitId: string | null
}
export interface Company {
  id: string
  name: string
  active: boolean
}
export interface DocumentPresentation {
  headerText: string
  footerText: string
  signatureText: string
  reportLayout?: ReportPdfLayout
}
export interface ReportBandImage {
  dataUrl: string
  scale: number
  x: number
  y: number
}
export interface ReportBand {
  text: string
  widthMm: number
  heightMm: number
  image?: ReportBandImage
}
export interface ReportPdfLayout {
  header: ReportBand
  footer: ReportBand
}
export interface ReportLayoutUnit {
  id: string
  name: string
  active: boolean
  hasLayout: boolean
}
export interface PresentationSettings {
  company: { version: number; presentation: Partial<DocumentPresentation> }
  unit: { version: number; presentation: Partial<DocumentPresentation> }
  effective: DocumentPresentation
}
export interface CompanyMembership {
  allowedPortals: PortalKind[]
  id: string
  userId: string
  companyId: string
  fullName: string
  email: string
  username: string | null
  role: 'USER' | 'ADMIN' | 'DOCTOR'
  active: boolean
  status: 'ACTIVE' | 'DISABLED'
  allUnits: boolean
  unitIds: string[]
  canManage: boolean
  units: Array<{ id: string; name: string; active: boolean }>
  signatureText: string | null
  preferencesVersion: number
  accessRole: { id: string; code: string; name: string; active: boolean }
}
