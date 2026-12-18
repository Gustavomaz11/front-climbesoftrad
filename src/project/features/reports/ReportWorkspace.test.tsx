import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { AuthenticationContext, type AuthenticationContextValue } from '../auth/auth-context'
import { WorkflowEditorBanner } from '../exam-workflow/WorkflowEditorBanner'
import { ReportSaveTime, ReportWorkspace, ReportWorkspaceHeader } from './components/ReportWorkspace'
import { ReportLifecyclePanel } from './ReportLifecyclePanel'
import type { CompletedReport } from './completed-report'

const exam = {
  id: 'exam', companyId: 'company', unitId: 'unit', unit: 'Unidade da central',
  originUnitName: 'Hospital de teste', patientName: 'Paciente de teste', modality: 'TC',
  studyDescription: 'Tomografia de tórax', performedAt: '2026-12-17T12:00:00Z',
}
const status = { workflowState: 'IN_PROGRESS', archivedAt: null, workflowVersion: 1, reportingUserId: 'doctor' } as const
const auth = (permissions: string[]) => ({
  user: { id: 'doctor', fullName: 'Médica de teste', role: 'DOCTOR', permissions },
}) as AuthenticationContextValue

it('shows the referring hospital and physician without the workspace controls or queue banner', () => {
  const html = renderToStaticMarkup(
    <AuthenticationContext.Provider value={auth([])}>
      <ReportWorkspaceHeader exam={exam} onBack={() => {}} />
      <WorkflowEditorBanner id={exam.id} status={status} alertsOnly onChange={() => {}} />
    </AuthenticationContext.Provider>,
  )
  expect(html).toMatch(/Paciente de teste.*Hospital de teste.*Tomografia de tórax.*Médica de teste.*Minha assinatura/)
  expect(html).not.toMatch(/Unidade da central|Minha fila|Estado:|Laudando|Minhas preferências|Tutorial/)
})

it('keeps the editing lock visible when routine workflow labels are hidden', () => {
  const html = renderToStaticMarkup(
    <AuthenticationContext.Provider value={auth([])}>
      <WorkflowEditorBanner id={exam.id} status={{ ...status, editingUserId: 'other', editingUserName: 'Outro médico' }}
        alertsOnly onChange={() => {}} />
    </AuthenticationContext.Provider>,
  )
  expect(html).toContain('Laudário aberto por Outro médico')
})

it('keeps the sidebar controls in order and respects permissions', () => {
  const render = (permissions: string[]) => renderToStaticMarkup(
    <AuthenticationContext.Provider value={auth(permissions)}>
      <ReportWorkspace exam={exam} actions={<ReportSaveTime updatedAt="2026-12-17T12:00:00Z" failed={false} />}>
        <article />
      </ReportWorkspace>
    </AuthenticationContext.Provider>,
  )
  const html = render(['attachments.view', 'patients.view', 'exams.view'])
  expect(html).toMatch(/Baixar DICOM.*Documentos do exame.*Histórico e comparativos.*Salvo às/)
  expect(html).not.toMatch(/Salvando|Alterações pendentes|animate-spin/)
  expect(render([])).not.toMatch(/Baixar DICOM|Documentos do exame|Histórico e comparativos/)
})

it('shows a failed save instead of claiming the last change was saved', () => {
  const html = renderToStaticMarkup(<ReportSaveTime updatedAt="2026-12-17T12:00:00Z" failed />)
  expect(html).toContain('Falha ao salvar')
  expect(html).not.toContain('Salvo às')
})

it('places the optional template panel before the paper and keeps the actions to its right', () => {
  const html = renderToStaticMarkup(
    <AuthenticationContext.Provider value={auth([])}>
      <ReportWorkspace exam={exam} templates={<aside>Modelos de laudo</aside>} actions={<button>Assinar e enviar</button>}>
        <article>Rascunho</article>
      </ReportWorkspace>
    </AuthenticationContext.Provider>,
  )
  expect(html).toMatch(/report-workspace-with-templates.*Modelos de laudo.*Rascunho.*Ações do laudo.*Assinar e enviar/)
})

it('keeps the preserved versions beside the paper, after the signed report actions', () => {
  const document: CompletedReport = {
    id: 'version', examId: exam.id, version: 1, exam: { ...exam, birthDate: '1990-01-01' },
    originUnitName: exam.originUnitName, physician: { name: 'Médica de teste', crm: '0000/SE' },
    finalizedAt: exam.performedAt, sentAt: exam.performedAt, digitallySigned: false,
    presentation: { headerText: '', footerText: '', signatureText: '' }, content: { type: 'doc' },
  }
  const html = renderToStaticMarkup(
    <AuthenticationContext.Provider value={auth([])}>
      <ReportWorkspace exam={exam} actions={<button>Imprimir</button>}
        afterActions={<ReportLifecyclePanel document={document} layout="editor" />}>
        <article />
      </ReportWorkspace>
    </AuthenticationContext.Provider>,
  )
  expect(html).toMatch(/<article.*<aside.*Imprimir.*Assinatura, versões e reavaliação.*Versões preservadas.*<\/aside>/)
  expect(html).not.toContain('Histórico de auditoria')
  expect(html).not.toContain('report-workspace-with-templates')
})
