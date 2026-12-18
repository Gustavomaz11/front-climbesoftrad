import { useCallback, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { CheckCircle2, RefreshCw, X } from 'lucide-react'
import { PageHeading } from '@/portal/PageHeading'
import { Button } from '../../../components/ui/Button'
import { useAuthentication } from '../../auth/auth-context'
import type { AuthenticatedUser } from '../../auth/auth.types'
import { ExamAttachmentsModal } from '../../attachments/components/ExamAttachmentsModal'
import { ExamsTable } from '../components/ExamsTable'
import type { Exam } from '../exam.types'
import { useLiveQueue } from '../use-live-queue'
import { AssignExamModal } from './AssignExamModal'
import { QueueActions } from './QueueActions'
import { QueueFilters, type QueueFiltersValue } from './QueueFilters'
import { queuePath, type QueueCount, type QueuePage, type QueuePhysician } from './exam-queue-api'

export const ManagementQueuePage = () => {
  const { user } = useAuthentication()
  if (!user) return null
  if (user.role !== 'ADMIN' && !['exams.assign', 'exams.view'].every(code => user.permissions.includes(code)))
    return <Navigate to="/dashboard" replace />
  return <ManagementQueue key={[user.id, user.activeCompany?.id, user.activeCompany?.selectedUnitId].join(':')} user={user} />
}

const initialFilters: QueueFiltersValue = { scope: 'UNASSIGNED', physician: '', search: '' }

const ManagementQueue = ({ user }: { user: AuthenticatedUser }) => {
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [selection, setSelection] = useState<Exam | null>(null)
  const [files, setFiles] = useState<{ exam: Exam; section: 'documents' | 'prior' } | null>(null)
  const [success, setSuccess] = useState<QueuePhysician | null>(null)
  const [error, setError] = useState('')
  const { scope, physician, search } = filters
  const [counts, setCounts] = useState<QueueCount[]>()
  const onLoaded = useCallback((data: QueuePage) => {
    setCounts(data.counts)
    const last = Math.max(1, Math.ceil(data.total / data.pageSize))
    setPage(current => Math.min(current, last))
  }, [])
  const queue = useLiveQueue<QueuePage>(queuePath(scope, physician, search, page), {
    onLoaded, refresh: version, delay: search ? 280 : 0,
  })
  const doctors = useLiveQueue<QueuePhysician[]>('/exam-queue/physicians', { refresh: version, interval: 60_000 })
  const result = queue?.data
  const refresh = () => { setError(''); setVersion(value => value + 1) }
  const change = (value: QueueFiltersValue) => { setFilters(value); setPage(1); setSuccess(null); setError('') }
  const failed = error || (queue?.failed ? 'Não foi possível atualizar os exames.' :
    doctors?.failed ? 'Não foi possível atualizar os médicos da unidade.' : '')
  const canRead = user.permissions.includes('attachments.view')

  return <main className="mx-auto w-full max-w-[1600px]">
    <PageHeading eyebrow="Gestão" title="Fila de Exames"
      description="Atribua os exames disponíveis e acompanhe o andamento dos laudos por médico."
      actions={<Button variant="outline" onClick={refresh} leftIcon={<RefreshCw size={15} />}>Atualizar</Button>} />
    <QueueFilters value={filters} onChange={change} counts={counts} doctors={doctors?.data ?? []} />
    {failed && <p className="mb-4 text-sm text-destructive" role="alert">{failed}</p>}
    {success && <div role="status" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm">
      <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
      <span className="min-w-36 flex-1">Exame atribuído a <strong>{success.name}</strong>.</span>
      <Button variant="outline" size="sm" onClick={() => change({ scope: 'ASSIGNED', physician: success.userId, search: '' })}>Ver fila</Button>
      <Button size="icon" variant="ghost" aria-label="Fechar aviso" onClick={() => setSuccess(null)}><X size={16} /></Button>
    </div>}
    <ExamsTable title={scope === 'UNASSIGNED' ? 'Exames sem atribuição' : 'Exames atribuídos'}
      exams={result?.items ?? []} page={page} total={result?.total ?? 0} pageSize={10}
      loading={!queue} permissions={user.permissions} onPageChange={setPage}
      renderActions={exam => <QueueActions exam={exam} canRead={canRead} canAssign={Boolean(doctors?.data && !doctors.failed && !queue?.failed)}
        onAssign={() => { setSelection(exam); setSuccess(null) }} onError={setError}
        onFiles={section => setFiles({ exam, section })} />} />
    {selection && <AssignExamModal exam={selection} doctors={doctors?.data ?? []} counts={counts ?? []}
      onClose={() => setSelection(null)} onRefresh={refresh}
      onDone={doctor => { setSelection(null); setSuccess(doctor); refresh() }} />}
    {files && <ExamAttachmentsModal exam={files.exam} readOnly section={files.section} onClose={() => setFiles(null)} />}
  </main>
}
