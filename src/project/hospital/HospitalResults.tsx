import { HospitalReportStatus } from './HospitalReportProgress'
import { Table as SurfaceTable, TableHeader as SurfaceTableHeader, TableRow as SurfaceTableRow, TableHead as SurfaceTableHead, TableBody as SurfaceTableBody, TableCell as SurfaceTableCell } from '@/components/ui/table'
import { Input as SurfaceInput } from '@/components/ui/input'
import { Card as SurfaceCard } from '@/components/ui/card'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Paperclip, Pill } from 'lucide-react'
import { listHospitalResults, type DeliverySummary, type HospitalResult } from '../features/reports/completed-report'
import { workspaceDocumentUrl } from '../features/companies/company-request-context'
import { useAuthentication } from '../features/auth/auth-context'

export function ReceivedDocuments({ hasPrescription, attachmentCount }: DeliverySummary) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span>Laudo</span>
      {hasPrescription && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 font-semibold text-emerald-800 dark:text-emerald-300">
          <Pill size={13} /> Prescrição Médica
        </span>
      )}
      {attachmentCount > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-1 font-semibold text-sky-800 dark:text-sky-300">
          <Paperclip size={13} /> {attachmentCount === 1 ? '1 anexo' : `${attachmentCount} anexos`}
        </span>
      )}
    </div>
  )
}

export const HospitalResults = () => {
  const { user } = useAuthentication()
  const [items, setItems] = useState<HospitalResult[]>([]),
    [error, setError] = useState(false),
    [loading, setLoading] = useState(true),
    [search, setSearch] = useState('')
  useEffect(() => {
    let active = true,
      sequence = 0
    const load = async () => {
      const request = ++sequence
      try {
        const result = await listHospitalResults()
        if (active && request === sequence) {
          setItems(result)
          setError(false)
        }
      } catch {
        if (active && request === sequence) setError(true)
      } finally {
        if (active && request === sequence) setLoading(false)
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])
  const visible = items.filter((item) =>
    `${item.exam.patientName} ${item.exam.studyDescription} ${item.physician.name}`
      .toLocaleLowerCase('pt-BR')
      .includes(search.toLocaleLowerCase('pt-BR')),
  )
  return (
    <SurfaceCard className="overflow-hidden rounded-xl border border-border bg-card gap-0 py-0 ring-0">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5">
        <div>
          <h2 className="text-lg font-bold">Laudos recebidos</h2>
          <p className="text-sm text-muted-foreground">
            Resultados enviados pelo ClimbeSoftRad para este hospital.
          </p>
        </div>
        <SurfaceInput
          aria-label="Buscar laudo recebido"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Paciente, exame ou médico…"
          className="rounded-lg border px-3 py-2 text-sm"
        />
      </div>
      {error && (
        <p role="alert" className="p-5 text-sm text-red-600 dark:text-red-400">
          Não foi possível atualizar os laudos. Verifique sua conexão.
        </p>
      )}
      <div className="overflow-x-auto">
        <SurfaceTable className="w-full text-left text-sm">
          <SurfaceTableHeader className="bg-muted text-xs uppercase text-muted-foreground">
            <SurfaceTableRow>
              {['Paciente', 'Exame', 'Médico que assinou', 'Documentos', 'Recebido em', 'Ação'].map((label) => (
                <SurfaceTableHead key={label} className="px-5 py-4">
                  {label}
                </SurfaceTableHead>
              ))}
            </SurfaceTableRow>
          </SurfaceTableHeader>
          <SurfaceTableBody className="divide-y">
            {visible.map((item) => (
              <SurfaceTableRow key={item.id}>
                <SurfaceTableCell className="min-w-36 max-w-56 px-4 py-4 font-semibold whitespace-normal wrap-anywhere">{item.exam.patientName}</SurfaceTableCell>
                <SurfaceTableCell className="min-w-48 max-w-72 px-4 py-4 whitespace-normal wrap-anywhere">
                  <p>{item.exam.modality} · {item.exam.studyDescription}</p>
                  {item.workflowState && <div className="mt-2"><HospitalReportStatus state={item.workflowState} /></div>}
                </SurfaceTableCell>
                <SurfaceTableCell className="min-w-36 max-w-56 px-4 py-4 whitespace-normal">
                  {item.physician.name}
                  <p className="text-xs text-muted-foreground">CRM {item.physician.crm}</p>
                </SurfaceTableCell>
                <SurfaceTableCell className="px-5 py-4">
                  <ReceivedDocuments hasPrescription={item.hasPrescription} attachmentCount={item.attachmentCount} />
                </SurfaceTableCell>
                <SurfaceTableCell className="min-w-28 px-4 py-4 whitespace-normal">{new Date(item.sentAt!).toLocaleString('pt-BR')}</SurfaceTableCell>
                <SurfaceTableCell className="px-5 py-4">
                  <Link
                    className="font-semibold text-foreground underline underline-offset-4"
                    to={workspaceDocumentUrl(
                      `/results/${item.id}`,
                      user!.activeCompany!.id,
                      item.originUnitId,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.hasPrescription || item.attachmentCount > 0 ? 'Abrir documentos' : 'Abrir laudo'}
                  </Link>
                </SurfaceTableCell>
              </SurfaceTableRow>
            ))}
          </SurfaceTableBody>
        </SurfaceTable>
      </div>
      {!visible.length && (
        <p className="p-10 text-center text-sm text-muted-foreground">
          {loading ? 'Carregando laudos…' : 'Nenhum laudo recebido.'}
        </p>
      )}
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">
        Atualização automática a cada 5 segundos · Até 200 resultados recentes
      </p>
    </SurfaceCard>
  )
}
