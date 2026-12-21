import { describe, expect, it, vi } from 'vitest'
import { portalNavigation } from './portal-navigation'
import type { AuthenticatedUser } from '@/project/features/auth/auth.types'

const user = (permissions: string[], role: AuthenticatedUser['role'] = 'USER') => ({ role, permissions } as AuthenticatedUser)

describe('Management navigation access', () => {
  it('shows the current Gestão menu and keeps modalities subject to catalog access', async () => {
    vi.stubEnv('VITE_PORTAL_KIND', 'configuracoes')
    vi.resetModules()
    try {
      const { portalNavigation: management } = await import('./portal-navigation')
      expect(management(user([], 'ADMIN')).map(item => item.label)).toEqual([
        'Fila de Exames', 'Reavaliação de laudos', 'Visão geral', 'PDF do laudo', 'Médicos', 'Unidades e Routers',
        'Modalidades', 'Usuários e vínculos', 'Cargos e permissões',
      ])
      expect(management(user(['exam.catalog.view'])).map(item => item.to)).toEqual(['/dashboard', '/settings/modalities'])
      expect(management(user(['company.settings.view'])).map(item => item.to)).toEqual(['/dashboard', '/settings/report-layout'])
      expect(management(user([])).map(item => item.to)).toEqual(['/dashboard'])
      expect(management(user(['exams.view'])).map(item => item.to)).toEqual(['/dashboard'])
      expect(management(user(['exams.assign'])).map(item => item.to)).toEqual(['/dashboard'])
      expect(management(user(['exams.view', 'exams.assign'])).map(item => item.to)).toContain('/settings/exam-queue')
    } finally {
      vi.unstubAllEnvs()
      vi.resetModules()
    }
  })
})

describe('Reporting navigation access', () => {
  it('shows only routes granted to the current user', () => {
    expect(portalNavigation(user(['patients.view'])).map(item => item.to)).toEqual(['/patients'])
    expect(portalNavigation(user([]))).toEqual([])
  })
  it('keeps reporting, overview and patients available for the platform administrator', () => {
    expect(portalNavigation(user([], 'ADMIN')).map(item => item.to)).toEqual(['/overview', '/dashboard', '/patients'])
  })
  it('restricts Meus laudos to doctors with both report and exam access', () => {
    const permissions = ['reports.view', 'exams.view']
    expect(portalNavigation(user(permissions, 'DOCTOR')).map(item => item.to)).toContain('/my-reports')
    expect(portalNavigation(user(['reports.view'], 'DOCTOR')).map(item => item.to)).not.toContain('/my-reports')
    expect(portalNavigation(user(permissions, 'ADMIN')).map(item => item.to)).not.toContain('/my-reports')
  })
  it('exposes the personal queue only to doctors with exam access', () => {
    expect(portalNavigation(user(['exams.view'], 'DOCTOR')).map(item => item.to)).toEqual(['/overview', '/dashboard', '/my-queue'])
    expect(portalNavigation(user(['exams.view'])).some(item => item.to === '/my-queue')).toBe(false)
    expect(portalNavigation(user([], 'DOCTOR'))).toEqual([])
  })
})
