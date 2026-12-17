import { CheckCircle2, ClipboardCheck, Flag, FolderInput, RefreshCw, Search, Upload } from 'lucide-react'
import { useState } from 'react'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { PageHeading } from '@/portal/PageHeading'
import { StatCard } from '@/portal/StatCard'
import { Alert } from '../components/ui/Alert'
import { DicomImportForm } from '../features/dicom/components/DicomImportForm'
import { HospitalReviewForm } from './HospitalReviewForm'
import { HospitalIntakeTable } from './HospitalIntakeTable'
import { useHospitalInbox } from './use-hospital-inbox'
import { hasPendingPriorRequest, needsHospitalReview, type HospitalStudyRow } from './manual-hospital-studies'
import { HospitalPriorExamRequests } from './HospitalPriorExamRequests'

export const HospitalInboxPage = () => {
  const inbox = useHospitalInbox()
  const { user, rows, canView, canSubmit, selected, setSelected, loading, error, notice, setNotice, refresh, search, setSearch, tab, setTab, visible, open } = inbox
  const canImport = canView && canSubmit && user?.permissions.includes('dicom.import')
  const [requestRow, setRequestRow] = useState<HospitalStudyRow | null>(null)
  const pending = rows.filter(hasPendingPriorRequest)
  const first = pending[0]
  return <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-7 lg:p-8">
    <PageHeading eyebrow="Portal Hospital" title="Envios de exames" description="Confira os dados e as imagens recebidas, complete o cadastro e envie para o ClimbeSoftRad." actions={<>
      <Button variant="outline" className="h-10 gap-2 px-4 text-xs" onClick={refresh}><RefreshCw className="size-3.5" />Atualizar</Button>
      {canImport && <Button asChild className="h-10 gap-2 px-4 text-xs"><a href="#upload-exames"><Upload className="size-3.5" />Importar exames</a></Button>}
    </>} />
    {!canView ? <Alert variant="warning">Seu usuário precisa de um vínculo com o perfil Hospital para acessar a recepção.</Alert> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Estudos recebidos" value={rows.length} icon={FolderInput} hint="Até 200 estudos recentes" loading={loading} /><StatCard label="Recebendo Exame" value={rows.filter(row => row.status === 'RECEIVING').length} icon={RefreshCw} hint="Aguarde todos os arquivos" tone="blue" loading={loading} /><StatCard label="Aguardando conferência" value={rows.filter(row => row.status === 'DRAFT').length} icon={ClipboardCheck} hint="Prontos para revisão" tone="amber" loading={loading} /><StatCard label="Enviados à central" value={rows.filter(row => row.status === 'SUBMITTED').length} icon={CheckCircle2} hint="Disponíveis no ClimbeSoftRad" tone="violet" loading={loading} /></div>
      {first && <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
        <Flag aria-hidden="true" className="size-4 text-amber-700 dark:text-amber-300" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Exames anteriores solicitados</p>
          <p className="text-xs">{first.fields.patientName || 'Nome não informado'} · {first.fields.studyDescription || 'Descrição pendente'}
            {pending.length > 1 && ` · Mais ${pending.length - 1} ${pending.length === 2 ? 'estudo pendente' : 'estudos pendentes'}`}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => {
          if (pending.length === 1) return setRequestRow(first)
          setSearch('')
          setTab('DRAFT')
          document.getElementById('estudos-hospital')?.scrollIntoView({ block: 'start' })
        }}>{pending.length === 1 ? 'Ver solicitação' : 'Ver solicitações'}</Button>
      </div>}
      {canImport && (
        <DicomImportForm hospital={{
          start: batch => {
            inbox.startManual(batch)
            requestAnimationFrame(() => document.getElementById('estudos-hospital')?.scrollIntoView({ block: 'start' }))
          },
          mark: inbox.markManual,
          discard: inbox.discardManual,
        }} />
      )}
      {error && <Alert variant="error">{error}</Alert>}{notice && <Alert variant="success" onDismiss={() => setNotice('')}>{notice}</Alert>}
      <Card id="estudos-hospital" className="scroll-mt-20 gap-0 overflow-hidden py-0 shadow-none"><CardHeader className="gap-4 border-b px-5 py-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle className="text-sm font-semibold">Estudos do hospital</CardTitle><p className="mt-1 text-[11px] text-muted-foreground">{tab === 'SUBMITTED' ? 'Acompanhe o andamento do laudo e o médico responsável por cada exame.' : 'Selecione o estudo para conferir os dados e enviar ao ClimbeSoftRad.'}</p></div><Badge variant="outline" className="gap-1.5 text-[10px] font-normal"><span className="size-1.5 rounded-full bg-emerald-500" />Atualização automática</Badge></div></CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3"><Tabs value={tab} onValueChange={value => setTab(value as 'DRAFT' | 'SUBMITTED')}><TabsList><TabsTrigger value="DRAFT" className="gap-2 text-xs">Para conferir<Badge variant="secondary" className="px-1.5 text-[10px]">{rows.filter(needsHospitalReview).length}</Badge></TabsTrigger><TabsTrigger value="SUBMITTED" className="text-xs">Enviados</TabsTrigger></TabsList></Tabs><div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-muted-foreground" /><Input aria-label="Buscar paciente, estudo ou médico" placeholder="Paciente, estudo ou médico…" value={search} onChange={event => setSearch(event.target.value)} className="h-9 pl-9 text-xs shadow-none" /></div></div>
        <HospitalIntakeTable rows={visible} canSubmit={canSubmit} loading={loading} submitted={tab === 'SUBMITTED'} onOpen={id => void open(id)} onDismissFailure={inbox.discardManual} onPriorRequest={setRequestRow} /><p className="border-t px-5 py-3 text-[10px] text-muted-foreground">Atualização a cada 5 segundos · Conferência liberada somente após o recebimento completo</p>
      </Card>
    </>}
    {canView && requestRow?.priorExamRequest && <HospitalPriorExamRequests request={requestRow.priorExamRequest} canSubmit={canSubmit}
      patient={String(requestRow.fields.patientName || 'Nome não informado')} exam={String(requestRow.fields.studyDescription || 'Descrição pendente')}
      onClose={() => { setRequestRow(null); refresh() }} />}
    {selected && <HospitalReviewForm key={selected.id} intake={selected} canSubmit={canSubmit} onClose={() => setSelected(null)} onDone={submitted => { setSelected(null); setNotice(submitted ? 'Estudo enviado. O paciente já está na fila do ClimbeSoftRad.' : 'Rascunho salvo para continuar a conferência.'); refresh() }} />}
  </main>
}
