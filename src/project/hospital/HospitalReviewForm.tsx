import { HospitalReportProgress } from './HospitalReportProgress'
import { Input as SurfaceInput } from '@/components/ui/input'
import { NativeSelect as SurfaceNativeSelect } from '@/components/ui/native-select'
import { useState, type FormEvent } from 'react'
import { ClipboardList, Paperclip, Send, Save } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { examPriorities } from '../features/exams/exam.types'
import { ModalitySelect } from '../features/exam-modalities/ModalitySelect'
import { intakeError, saveHospitalIntake, type HospitalIntake } from './hospital-api'
import { HospitalDicomPreview } from './HospitalDicomPreview'
import { HospitalReviewAttachments } from './HospitalReviewAttachments'
import { initialHospitalFields, reviewedHospitalFields } from './hospital-review-fields'
const fieldClass = 'mt-1 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm focus:border-cyan-600 focus:outline-cyan-600 disabled:bg-muted'

export const HospitalReviewForm = ({ intake, canSubmit, onClose, onDone }: {
  intake: HospitalIntake; canSubmit: boolean; onClose: () => void; onDone: (submitted: boolean) => void
}) => {
  const [fields, setFields] = useState<Record<string, string>>(() => initialHospitalFields(intake))
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [tab, setTab] = useState('exam')
  const [documents, setDocuments] = useState({ version: intake.version, attachments: intake.attachments ?? [] })
  const readOnly = intake.status !== 'DRAFT' || !canSubmit
  const fieldsLocked = readOnly || !!intake.examId
  const update = (key: string, value: string) => setFields(previous => ({ ...previous, [key]: value }))
  const save = async (submit: boolean) => {
    if (busy || readOnly) return
    setBusy(true)
    setError('')
    try {
      const payload = intake.examId && intake.submittedFields ? { ...intake.submittedFields } : reviewedHospitalFields(fields)
      await saveHospitalIntake({ ...intake, version: documents.version }, payload, submit)
      onDone(submit)
    } catch (failure) { setError(intakeError(failure)) }
    finally { setBusy(false) }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void save(true) }
  const attachments = <HospitalReviewAttachments intakeId={intake.id} state={documents}
    onChange={setDocuments} busy={busy} onBusy={setBusy} readOnly={readOnly} />
  const input = (key: string, label: string, type = 'text', required = false, maxLength = 120, metadataOnly = false) =>
    <label className="block text-sm font-semibold text-muted-foreground">{label}{required ? ' *' : ''}
      <SurfaceInput name={key} type={type} value={fields[key] ?? ''} onChange={event => update(key, event.target.value)}
        required={required} maxLength={maxLength} readOnly={metadataOnly}
        step={['datetime-local', 'time', 'number'].includes(type) ? 'any' : undefined}
        min={type === 'number' ? 0.001 : undefined} max={key === 'heightMeters' ? 10 : key === 'weightKg' ? 10000 : undefined}
        disabled={busy || fieldsLocked} className={fieldClass} />
    </label>
  return <Modal open title={readOnly ? 'Dados do estudo' : 'Revisar e enviar para o ClimbeSoftRad'} description="Conferência do hospital" size="lg" dismissible={!busy} onClose={onClose}>
    <Tabs value={tab} onValueChange={setTab} className="mt-3">
      <TabsList aria-label="Conferência do hospital">
        <TabsTrigger value="exam" disabled={busy}><ClipboardList size={15} /> Dados do exame</TabsTrigger>
        <TabsTrigger value="attachments" disabled={busy}><Paperclip size={15} /> Anexos{documents.attachments.length > 0 && ` (${documents.attachments.length})`}</TabsTrigger>
      </TabsList>
      <TabsContent value="attachments">
        {attachments}
        <div className="mt-4 flex justify-end border-t pt-4"><Button variant="outline" disabled={busy} onClick={() => setTab('exam')}>Voltar aos dados do exame</Button></div>
      </TabsContent>
      <TabsContent value="exam">
      {intake.status === 'SUBMITTED' ? intake.report && (
        <section className="mt-3 space-y-2 rounded-lg border bg-muted/40 p-4">
          <h3 className="text-sm font-semibold">Situação do laudo</h3>
          <HospitalReportProgress report={intake.report} unitId={intake.unitId} details />
        </section>
      ) : <p className="mt-3 text-sm text-muted-foreground">Os campos disponíveis foram preenchidos a partir do DICOM. Confira a identificação do paciente e complete os campos obrigatórios.</p>}
      {intake.status !== 'RECEIVING' && <HospitalDicomPreview intakeId={intake.id} />}
      <div className={`mt-4 rounded-lg p-3 text-sm ${intake.destination ? 'bg-muted text-cyan-900' : 'bg-amber-500/10 text-amber-900'}`}>
        {intake.destination ? <><span className="font-bold">Destinatário do envio: ClimbeSoftRad</span><p className="mt-1">Central: {intake.destination.companyName} · Hospital: {intake.destination.unitName}. {intake.status === 'DRAFT' && 'O estudo fica no hospital até a confirmação do envio.'}</p></>
          : 'O encaminhamento desta unidade ainda não está configurado. A administração deve definir a empresa destinatária antes do envio.'}
      </div>
      {intake.issues.length > 0 && <div className="mt-4 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-900">
        <p className="font-bold">Pontos indicados na importação</p><ul className="mt-2 list-disc pl-5">{intake.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>
      </div>}
      <form onSubmit={submit} className="mt-5 space-y-5">
        <fieldset disabled={busy || fieldsLocked} className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-bold text-foreground">Paciente</legend>
          {input('patientName', 'Nome completo', 'text', true)}
          {input('socialName', 'Nome social')}
          {input('birthDate', 'Data de nascimento', 'date', true)}
          <label className="text-sm font-semibold text-muted-foreground">Sexo cadastral *
            <SurfaceNativeSelect name="sex" required value={fields.sex ?? ''} onChange={event => update('sex', event.target.value)} className={fieldClass}>
              <option value="">Selecione</option><option value="FEMININO">Feminino</option><option value="MASCULINO">Masculino</option>
            </SurfaceNativeSelect>
          </label>
          {input('identity', 'Documento de identificação', 'text', false, 80)}
          {input('country', 'País', 'text', true, 80)}
          {input('email', 'E-mail', 'email', false, 255)}
          {input('heightMeters', 'Altura (m)', 'number')}
          {input('weightKg', 'Peso (kg)', 'number')}
        </fieldset>
        <fieldset disabled={busy || fieldsLocked} className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-bold text-foreground">Exame</legend>
          {input('studyDescription', 'Descrição do exame', 'text', true, 180)}
          <ModalitySelect label="Modalidade *" value={fields.modality ?? ''} onChange={value=>update('modality',value)} />
          {input('studyDate', 'Data do estudo (DICOM)', 'date', false, 10, true)}
          {input('studyTime', 'Horário do estudo (DICOM)', 'time', false, 16, true)}
          {input('institutionName', 'Instituição informada no DICOM')}
          {input('studyId', 'Identificador do estudo (Study ID)', 'text', false, 64)}
          {input('performedAt', 'Data e hora do exame', 'datetime-local', true)}
          <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">A data e o horário do estudo preservam o valor original do arquivo. Confira a data e hora do exame antes de salvar ou enviar; esse campo usa o fuso deste computador: {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
          <label className="text-sm font-semibold text-muted-foreground">Prioridade *
            <SurfaceNativeSelect name="priority" required value={fields.priority ?? 'ROTINA'} onChange={event => update('priority', event.target.value)} className={fieldClass}>
              {examPriorities.map(value => <option key={value}>{value}</option>)}
            </SurfaceNativeSelect>
          </label>
          {input('accessionNumber', 'Número de acesso', 'text', false, 80)}
          {input('requesterName', 'Médico solicitante')}
          {input('requesterReference', 'CRM ou referência do solicitante', 'text', false, 140)}
          {input('healthInsurance', 'Convênio', 'text', false, 100)}
        </fieldset>
        <div className="rounded-xl border border-border bg-muted p-3 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">{intake.fileCount} {intake.fileCount === 1 ? 'arquivo DICOM validado' : 'arquivos DICOM validados'}</p>
          <p className="mt-1 break-all text-xs">UID DICOM do estudo: {intake.studyUid}</p>
        </div>
        {attachments}
        {error && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
          <Button variant="ghost" onClick={onClose} disabled={busy}>Fechar</Button>
          {!readOnly && <>{!intake.examId && <Button variant="outline" onClick={() => void save(false)} disabled={busy} leftIcon={<Save size={16} />}>Salvar rascunho</Button>}
            <Button type="submit" disabled={busy || !intake.destination} leftIcon={<Send size={16} />}>{busy ? 'Processando…' : 'Enviar para o ClimbeSoftRad'}</Button></>}
        </div>
      </form>
      </TabsContent>
    </Tabs>
  </Modal>
}
