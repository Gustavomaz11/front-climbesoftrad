import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { HospitalDicomPreview } from './HospitalDicomPreview'

it('offers only the DICOM ZIP download during hospital review', () => {
  const html = renderToStaticMarkup(<HospitalDicomPreview intakeId="intake-1" />)
  expect(html.match(/<button\b/g)).toHaveLength(1)
  expect(html).toContain('type="button"')
  expect(html).toContain('Baixar DICOM')
  expect(html).toContain('ZIP')
  expect(html).not.toMatch(/Abrir DICOM|outra aba|<iframe|target="_blank"/)
})
