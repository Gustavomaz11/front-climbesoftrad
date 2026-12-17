import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, FileCheck2, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeading } from '@/portal/PageHeading'
import { useAuthentication } from '../auth/auth-context'
import { workspaceDocumentUrl } from '../companies/company-request-context'
import { downloadStudy, studyDownloadError } from '../dicom/download-study'
import { listMyReports, type MyReport } from './report-lifecycle-api'
import './my-reports.css'

const pageSize = 10
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function MyReportsPage() {
  const { user } = useAuthentication()
  if (!user) return null
  if (user.role !== 'DOCTOR' || !user.activeCompany || !user.permissions.includes('exams.view') || !user.permissions.includes('reports.view'))
    return <Navigate to="/dashboard" replace />
  return <ReportList key={[user.id, user.activeCompany.id, user.activeCompany.selectedUnitId].join('/')}
    companyId={user.activeCompany.id} canDownload={user.permissions.includes('attachments.view')} />
}

function ReportList({ companyId, canDownload }: { companyId: string; canDownload: boolean }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [data, setData] = useState<{ items: MyReport[]; total: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState<string | null>(null)
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize))

  useEffect(() => {
    let active = true
    const load = async () => {
      setError('')
      setLoading(true)
      try {
        const result = await listMyReports(search, page, pageSize)
        if (active) setData(result)
      } catch {
        if (active) {
          setData(null)
          setError('Não foi possível consultar seus laudos. Tente atualizar a lista.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    const timer = window.setTimeout(() => void load(), search ? 300 : 0)
    const reload = () => setRevision(current => current + 1)
    window.addEventListener('focus', reload)
    return () => {
      active = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', reload)
    }
  }, [page, search, revision])

  const download = async (id: string) => {
    setError('')
    setDownloading(id)
    try { await downloadStudy(id) }
    catch (reason) { setError(studyDownloadError(reason)) }
    finally { setDownloading(null) }
  }

  return <main className="my-reports">
    <PageHeading eyebrow="Histórico de exames" title="Meus laudos"
      description="Consulte a última versão que você assinou de cada exame, da mais recente para a mais antiga."
      actions={<Button variant="outline" disabled={loading} onClick={() => setRevision(current => current + 1)}><RefreshCw className="size-4" />Atualizar</Button>} />
    <Card className="gap-0 py-0 shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="relative w-full max-w-md">
          <Search aria-hidden="true" className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
          <Input type="search" aria-label="Pesquisar meus laudos" placeholder="Paciente, exame ou unidade…" maxLength={120}
            value={search} onChange={event => { setPage(1); setSearch(event.target.value) }} className="h-9 pl-9" />
        </div>
        <span className="text-xs text-muted-foreground" role="status">
          {loading ? 'Consultando laudos…' : data && `${data.total} ${data.total === 1 ? 'exame laudado' : 'exames laudados'}`}
        </span>
      </div>
      {error && <p role="alert" className="border-b p-4 text-sm text-destructive">{error}</p>}
      <div aria-busy={loading}>
        <div className="my-report-head my-report-grid bg-muted/50 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          <span>Paciente e exame</span><span>Unidade</span><span>Assinatura</span><span>Entrega</span><span className="text-right">Ações</span>
        </div>
        <ul className="divide-y">
          {data?.items.map(item => {
            const path = workspaceDocumentUrl('/report-history/' + item.id, companyId, item.unitId)
            return <li key={item.id} className="my-report-grid cursor-pointer text-[13px] hover:bg-muted/40"
              onDoubleClick={() => window.open(path, '_blank', 'noopener,noreferrer')}>
              <div className="space-y-1">
                <p className="text-sm font-semibold">{item.patientName}</p>
                <p>{item.modality} · {item.studyDescription}</p>
                <p className="text-xs text-muted-foreground">Exame em {date.format(new Date(item.performedAt))}</p>
              </div>
              <p><span className="my-report-caption">Unidade</span>{item.originUnitName || item.unit}</p>
              <div>
                <p><span className="my-report-caption">Assinado em</span>{date.format(new Date(item.finalizedAt))}</p>
                <p className="mt-1 text-xs text-muted-foreground">Versão {item.version}</p>
              </div>
              <div>{item.sentAt ? <>
                <p className="font-medium text-emerald-700 dark:text-emerald-400">Enviado ao hospital</p>
                <p className="mt-1 text-xs text-muted-foreground">{date.format(new Date(item.sentAt))}</p>
              </> : <span className="text-muted-foreground">{item.originUnitName ? 'Sem envio registrado' : 'Sem hospital de origem'}</span>}</div>
              <div className="my-report-actions flex items-center justify-end gap-2" onDoubleClick={event => event.stopPropagation()}>
                {canDownload && <Button variant="outline" size="icon" className="size-8 shrink-0"
                  title={item.hasImages ? 'Baixar exame DICOM' : 'Sem imagens DICOM'} aria-label={`Baixar DICOM de ${item.patientName}`}
                  disabled={!item.hasImages || !!downloading} onClick={event => { if (event.detail <= 1) void download(item.examId) }}>
                  <Download className="size-4" />
                </Button>}
                <Button asChild variant="outline" size="sm"><Link to={path} target="_blank" rel="noopener noreferrer"
                  aria-label={`Ver laudo de ${item.patientName}, versão ${item.version}`}><FileCheck2 className="size-4" />Ver laudo</Link></Button>
              </div>
            </li>
          })}
        </ul>
        {data && !data.items.length && !loading && <p className="p-10 text-center text-sm text-muted-foreground">
          {search.trim() ? 'Nenhum laudo encontrado para esta busca.' : 'Você ainda não assinou laudos nesta seleção de unidades.'}
        </p>}
      </div>
      {data && totalPages > 1 && <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
        <span>Página {page} de {totalPages}</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeft />Anterior</Button>
          <Button size="sm" variant="outline" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>Próxima<ChevronRight /></Button>
        </div>
      </footer>}
    </Card>
  </main>
}
