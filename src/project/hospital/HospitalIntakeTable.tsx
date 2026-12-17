import { ArrowRight, CheckCircle2, Flag, FolderInput, LoaderCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { HospitalReportProgress } from './HospitalReportProgress'
import { hospitalBirthDateLabel } from './hospital-patient-summary'
import { hasPendingPriorRequest, type HospitalStudyRow } from './manual-hospital-studies'

const preparingLabels = {
  uploading: 'Preparando no hospital', validating: 'Validando arquivos',
  interrupted: 'Preparação interrompida', failed: 'Falha na validação',
}
interface Props {
  rows: HospitalStudyRow[]
  canSubmit: boolean
  loading: boolean
  submitted: boolean
  onOpen: (id: string) => void
  onDismissFailure: (deliveryId: string) => void
  onPriorRequest: (row: HospitalStudyRow) => void
}
export function HospitalIntakeTable({ rows, canSubmit, loading, submitted, onOpen, onDismissFailure, onPriorRequest }: Props) {
  return <>
    <Table className="min-w-[820px]">
      <TableHeader><TableRow className="bg-muted/70 hover:bg-muted/70">
        {['Paciente', 'Exame', 'Instituição', 'Arquivos', submitted ? 'Situação do laudo' : 'Situação', ''].map((label, index) =>
          <TableHead key={index} className="h-11 px-4 text-[10px] uppercase">{label}</TableHead>)}
      </TableRow></TableHeader>
      <TableBody>{rows.map(row => {
        const receiving = row.status === 'RECEIVING'
        const problem = row.preparation === 'interrupted' || row.preparation === 'failed' || Boolean(row.receipt?.failed)
        const label = row.preparation ? preparingLabels[row.preparation]
          : row.status === 'DRAFT' ? 'Aguardando conferência' : receiving ? 'Recebendo exame' : 'Enviado'
        return <TableRow key={row.id}>
          <TableCell className="min-w-36 max-w-56 px-4 py-4 whitespace-normal wrap-anywhere">
            <p className="font-semibold text-foreground">{row.fields.patientName || 'Nome não informado'}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{hospitalBirthDateLabel(row.fields.birthDate)}</p>
          </TableCell>
          <TableCell className="min-w-36 max-w-60 px-4 whitespace-normal wrap-anywhere">
            <p className="font-medium" title={String(row.fields.studyDescription || '')}>{row.fields.studyDescription || 'Descrição pendente'}</p>
            <Badge variant="secondary" className="mt-1.5 rounded-md bg-background text-[10px] font-medium">{row.fields.modality || 'Pendente'}</Badge>
          </TableCell>
          <TableCell className="max-w-48 whitespace-normal px-4 text-xs text-muted-foreground">{row.fields.institutionName || 'Instituição não informada'}</TableCell>
          <TableCell className="px-4">
            <span className="font-medium tabular-nums">{row.fileCount}</span>
            {row.preparation && <span className="ml-1 text-[10px] text-muted-foreground">na preparação</span>}
            {receiving && Boolean(row.receipt?.expected) && <p className="mt-1 text-[10px] text-muted-foreground">{row.receipt?.validated}/{row.receipt?.expected} validados no lote</p>}
          </TableCell>
          <TableCell className="min-w-48 max-w-64 px-4 py-3">
            {row.status === 'SUBMITTED' && row.report
              ? <HospitalReportProgress report={row.report} unitId={row.unitId} />
              : <Badge variant="outline" className={problem ? 'text-destructive' : receiving ? 'gap-1.5 text-blue-700 dark:text-blue-300' : row.status === 'DRAFT' ? 'text-amber-700 dark:text-amber-400' : 'gap-1.5 text-emerald-700 dark:text-emerald-400'}>
              {receiving && !problem && <LoaderCircle aria-hidden="true" className="size-3 animate-spin" />}
              {row.status === 'SUBMITTED' && <CheckCircle2 aria-hidden="true" className="size-3" />}
              {label}
            </Badge>}
            {row.priorExamRequest && <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={() => onPriorRequest(row)}
              className={hasPendingPriorRequest(row)
                ? 'mt-1.5 flex h-auto gap-1.5 border-amber-500/50 bg-amber-500/10 py-1 text-xs text-amber-800 dark:text-amber-300'
                : 'mt-1.5 flex h-auto gap-1.5 py-1 text-xs text-muted-foreground'}>
              {hasPendingPriorRequest(row)
                ? <><Flag aria-hidden="true" className="size-3.5" />Exames anteriores solicitados</>
                : <><CheckCircle2 aria-hidden="true" className="size-3.5" />Exames anteriores enviados</>}
            </Button>}
          </TableCell>
          <TableCell className="px-4 text-right">
            {row.failedDeliveryId ? <Button variant="ghost" className="h-8 text-xs" onClick={() => onDismissFailure(row.failedDeliveryId!)}>Dispensar aviso</Button> : receiving ? <span className="text-xs text-muted-foreground">
              {row.preparation === 'interrupted' ? 'Retome a preparação acima' : problem ? 'Confira os arquivos da importação' : 'Aguarde a validação'}
            </span> : <Button variant="outline" className="h-8 gap-2 text-xs" onClick={() => onOpen(row.id)}>
              {row.status === 'DRAFT' ? (canSubmit ? 'Conferir e enviar' : 'Ver estudo') : 'Ver envio'}<ArrowRight className="size-3.5" />
            </Button>}
          </TableCell>
        </TableRow>
      })}</TableBody>
    </Table>
    {!rows.length && <div className="grid min-h-64 place-content-center gap-3 p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground"><FolderInput className="size-6" /></span>
      <p className="text-sm font-medium">{loading ? 'Carregando estudos…' : submitted ? 'Nenhum estudo enviado' : 'Nenhum estudo aguardando conferência'}</p>
      <p className="max-w-sm text-xs leading-5 text-muted-foreground">{submitted ? 'Os estudos confirmados para o ClimbeSoftRad aparecem aqui.' : 'Os estudos importados manualmente e os recebidos pelo Router aparecem aqui.'}</p>
    </div>}
  </>
}
