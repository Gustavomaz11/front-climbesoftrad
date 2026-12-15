import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import { AuthenticationContext, type AuthenticationContextValue } from '../auth/auth-context'
import { StudyImagesPage } from './StudyImagesPage'

const renderImages = (permissions: string[]) => {
  const auth = { user: { permissions } } as AuthenticationContextValue
  return renderToStaticMarkup(
    <AuthenticationContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/images/test?view=history']}>
        <Routes>
          <Route path="/images/:examId" element={<StudyImagesPage />} />
        </Routes>
      </MemoryRouter>
    </AuthenticationContext.Provider>,
  )
}

it('offers DICOM download without a viewer or archive retry, even for viewer users', () => {
  const html = renderImages(['exams.view', 'attachments.view', 'exams.viewer.open', 'dicom.import'])
  expect(html).toContain('Baixar DICOM')
  expect(html).not.toMatch(/<iframe|Abrir visualizador|Retomar envio|Confirmar término/)
})

it('does not grant DICOM downloads to users with viewer access alone', () => {
  const html = renderImages(['exams.view', 'exams.viewer.open'])
  expect(html).not.toContain('Baixar DICOM')
  expect(html).toContain('Seu acesso não permite baixar')
})
