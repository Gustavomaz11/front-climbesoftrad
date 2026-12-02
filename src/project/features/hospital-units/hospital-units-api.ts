import { apiRequest, apiRequestJson, HttpResponseError } from '../auth/auth-http-client'
import { companyRequestContext } from '../companies/company-request-context'
import type { CnpjCompany, CreateHospitalUnitPayload, HospitalUnit } from './hospital-unit.types'

export const lookupUnitCnpj = (cnpj: string) => apiRequestJson<CnpjCompany>('/hospital-units/cnpj-lookup', { method: 'POST', body: JSON.stringify({ cnpj }) }, { authenticated: true })
const installerPath = (unitId: string) => `/hospital-units/${encodeURIComponent(unitId)}/router-installer`

export const getRouterInstallerAvailability = (unitId: string, signal: AbortSignal) =>
  apiRequestJson<{ available: boolean; mode?: 'review' }>(installerPath(unitId), { signal }, { authenticated: true })

export const issueRouterSetupCode = (signal: AbortSignal) =>
  apiRequestJson<{ code: string; expiresAt: string }>('/router-setup/codes', { method: 'POST', signal }, { authenticated: true })

const saveDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export const downloadRouterAssistant = async (signal: AbortSignal) => {
  const stamp = companyRequestContext.capture()
  const response = await apiRequest('/router-setup/assistant', { signal }, { authenticated: true })
  if (!response.ok) throw new HttpResponseError(response.status)
  if (response.headers.get('Content-Type')?.split(';')[0] !== 'application/octet-stream') throw new Error('Formato de assistente inesperado.')
  const blob = await response.blob()
  companyRequestContext.assertCurrent(stamp)
  signal.throwIfAborted()
  saveDownload(blob, 'ClimbeSoftRad-Configurar.exe')
}

export const downloadRouterInstaller = async (unitId: string, signal: AbortSignal) => {
  const stamp = companyRequestContext.capture()
  const response = await apiRequest(installerPath(unitId), { method: 'POST', signal }, { authenticated: true })
  if (!response.ok) throw new HttpResponseError(response.status)
  const type = response.headers.get('Content-Type')?.split(';')[0]
  if (type !== 'application/zip' && type !== 'application/x-msi') throw new Error('Formato de instalador inesperado.')
  const blob = await response.blob()
  companyRequestContext.assertCurrent(stamp)
  signal.throwIfAborted()
  saveDownload(blob, `Router-${unitId}.${type === 'application/zip' ? 'zip' : 'msi'}`)
}

export const listHospitalUnits = () =>
  apiRequestJson<HospitalUnit[]>('/hospital-units', { method: 'GET' }, { authenticated: true })

export const listHospitalUnitsForAdministration = () =>
  apiRequestJson<HospitalUnit[]>(
    '/hospital-units/admin',
    { method: 'GET' },
    { authenticated: true },
  )

export const createHospitalUnit = (payload: CreateHospitalUnitPayload) =>
  apiRequestJson<HospitalUnit>(
    '/hospital-units',
    { method: 'POST', body: JSON.stringify(payload) },
    { authenticated: true },
  )

export const revokeHospitalUnit = (id: string) =>
  apiRequestJson<HospitalUnit>(
    `/hospital-units/${id}/revoke`,
    { method: 'PATCH' },
    { authenticated: true },
  )

export const reactivateHospitalUnit = (id: string) =>
  apiRequestJson<HospitalUnit>(
    `/hospital-units/${id}/reactivate`,
    { method: 'PATCH' },
    { authenticated: true },
  )

export const updateHospitalUnit = (id: string, payload: CreateHospitalUnitPayload) =>
  apiRequestJson<HospitalUnit>(
    `/hospital-units/${id}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    { authenticated: true },
  )
