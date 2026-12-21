import { useCallback, useEffect, useState } from 'react'
import { Building2, Copy, LoaderCircle, PanelBottom, PanelTop, RotateCcw, Save } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeading } from '@/portal/PageHeading'
import { Alert } from '../../components/ui/Alert'
import { useAuthentication } from '../auth/auth-context'
import { HttpResponseError } from '../auth/auth-http-client'
import { hasPermission } from '../auth/auth.types'
import { hasBandContent, originalReportLayout, unitReportLayout } from '../reports/report-layout'
import { getPresentationSettings, listReportLayoutUnits, saveReportLayout } from './company-api'
import type { PresentationSettings, ReportLayoutUnit, ReportPdfLayout } from './company.types'
import { ReportBandEditor } from './components/ReportBandEditor'
import { ReportLayoutPreview } from './components/ReportLayoutPreview'

type Side = keyof ReportPdfLayout

export function ReportLayoutPage() {
  const { user } = useAuthentication()
  if (!user?.activeCompany || !hasPermission(user, 'company.settings.view')) return <Navigate to="/dashboard" replace />
  const { id, selectedUnitId } = user.activeCompany
  return <UnitLayouts key={id + ':' + selectedUnitId} initialUnitId={selectedUnitId}
    editable={hasPermission(user, 'company.settings.manage')} />
}

function UnitLayouts({ initialUnitId, editable }: { initialUnitId: string | null; editable: boolean }) {
  const [units, setUnits] = useState<ReportLayoutUnit[]>([])
  const [unitId, setUnitId] = useState(initialUnitId)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    void listReportLayoutUnits().then(items => {
      if (active) setUnits(items)
    }).catch(reason => {
      if (active) setError(reason instanceof HttpResponseError && reason.status === 404
        ? 'A configuração de PDFs por unidade aguarda a atualização da API.'
        : 'Não foi possível carregar as unidades.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [reload])

  const updateStatus = useCallback((id: string, hasLayout: boolean) => {
    setUnits(current => current.map(item => item.id === id ? { ...item, hasLayout } : item))
  }, [])
  const unit = units.find(item => item.id === unitId) ?? units[0]
  if (unit) return <LayoutEditor key={unit.id} unit={unit} units={units} editable={editable}
    onSelect={setUnitId} onStatus={updateStatus} />
  return <main className="mx-auto w-full max-w-[1360px]">
    <PageHeading eyebrow="Gestão" title="PDF do laudo" />
    {loading ? <p role="status">Carregando unidades…</p> : error ? (
      <Alert variant="error">{error}
        <button className="ml-2 underline" onClick={() => {
          setError('')
          setLoading(true)
          setReload(value => value + 1)
        }}>Tentar novamente</button>
      </Alert>
    ) : <Alert variant="info">Nenhuma unidade disponível para este acesso.</Alert>}
  </main>
}

interface EditorProps {
  unit: ReportLayoutUnit
  units: ReportLayoutUnit[]
  editable: boolean
  onSelect: (id: string) => void
  onStatus: (id: string, hasLayout: boolean) => void
}

function LayoutEditor({ unit, units, editable, onSelect, onStatus }: EditorProps) {
  const [reload, setReload] = useState(0)
  const [settings, setSettings] = useState<PresentationSettings | null>(null)
  const [draft, setDraft] = useState<ReportPdfLayout | null>(null)
  const layout = draft ?? (settings && unitReportLayout(settings))
  const empty = !layout || (!hasBandContent(layout.header) && !hasBandContent(layout.footer))
  const previousLayout = settings?.company.presentation.reportLayout
  const [confirmation, setConfirmation] = useState<'restore' | ReportLayoutUnit | null>(null)
  const [side, setSide] = useState<Side>('header')
  const [overflow, setOverflow] = useState<Side | null>(null)
  const [saving, setSaving] = useState(false)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    void getPresentationSettings(unit.id).then(data => {
      if (!active) return
      setSettings(data)
      onStatus(unit.id, Boolean(data.unit.presentation.reportLayout))
    }).catch(() => {
      if (active) setError('Não foi possível carregar o modelo do laudo.')
    })
    return () => { active = false }
  }, [unit.id, reload, onStatus])

  const busy = saving || reading
  const change = (value: ReportPdfLayout | null) => {
    setDraft(value)
    setError('')
    setSaved(false)
  }
  const save = async (value: ReportPdfLayout) => {
    if (!editable || busy || !settings) return
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const result = await saveReportLayout(unit.id, settings.unit.version, value)
      setSettings(result)
      onStatus(unit.id, Boolean(result.unit.presentation.reportLayout))
      setDraft(null)
      setSaved(true)
    } catch (reason) {
      const status = reason instanceof HttpResponseError ? reason.status : null
      setError(status === 409 ? 'Outra pessoa alterou a configuração desta unidade. Recarregue antes de editar.'
        : status === 400 || status === 413 ? 'Confira o tamanho e o formato das imagens antes de salvar.'
        : 'Não foi possível salvar. Confira sua conexão e a permissão para alterar esta unidade.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1360px]">
      <PageHeading eyebrow="Gestão" title="PDF do laudo"
        description="Personalize o cabeçalho e o rodapé dos laudos de cada unidade."
        actions={editable && <>
          <Button variant="outline" aria-label="Descartar alterações" disabled={busy || !draft} onClick={() => change(null)}>
            <span>Descartar<span className="hidden sm:inline"> alterações</span></span>
          </Button>
          <Button disabled={busy || !draft || Boolean(overflow) || (empty && !unit.hasLayout)}
            onClick={() => { if (empty) setConfirmation('restore'); else if (draft) void save(draft) }}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            {saving ? 'Salvando…' : draft && empty && unit.hasLayout ? 'Restaurar original' : 'Salvar para a unidade'}
          </Button>
        </>} />
      <Card className="mb-5 grid items-center gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 space-y-2">
          <label htmlFor="report-unit" className="flex items-center gap-2 text-sm font-semibold">
            <Building2 className="size-4 text-primary" /> Unidade do exame
          </label>
          <NativeSelect id="report-unit" value={unit.id} disabled={busy}
            onChange={event => {
              const next = units.find(item => item.id === event.target.value)
              if (!next || next.id === unit.id) return
              if (draft) setConfirmation(next)
              else onSelect(next.id)
            }}>
            {units.map(item => <NativeSelectOption key={item.id} value={item.id}>
              {item.name}{!item.active && ' (inativa)'} · {item.hasLayout ? 'Personalizado' : 'Original'}
            </NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 basis-52">
            <h2 className="text-sm font-semibold">{unit.hasLayout ? 'Modelo personalizado' : 'Formato original'}</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {unit.hasLayout ? 'Todos os médicos usam este modelo ao laudar exames desta unidade.'
                : 'A Gestão pode criar um modelo exclusivo para esta unidade.'} Laudos já assinados permanecem iguais.
            </p>
          </div>
          {editable && settings && unit.hasLayout && !empty && <Button variant="outline" size="sm" disabled={busy}
            onClick={() => setConfirmation('restore')}><RotateCcw /> Restaurar original</Button>}
          {editable && !unit.hasLayout && !draft && previousLayout &&
            <Button variant="outline" size="sm" disabled={busy} onClick={() => change(previousLayout)}>
              <Copy /> Copiar modelo anterior da empresa
            </Button>}
        </div>
      </Card>
      <AlertDialog open={Boolean(confirmation)} onOpenChange={open => { if (!open) setConfirmation(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation === 'restore' ? 'Restaurar o formato original?' : 'Trocar de unidade?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation === 'restore'
                ? `Os próximos laudos de ${unit.name} usarão o formato original. Os laudos já assinados serão preservados.`
                : `Ao abrir ${confirmation?.name}, você perderá as alterações não salvas de ${unit.name}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (confirmation === 'restore') void save(originalReportLayout())
              else if (confirmation) onSelect(confirmation.id)
            }}>{confirmation === 'restore' ? 'Confirmar restauração' : 'Descartar e trocar'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {error && <Alert variant="error" className="mb-4">
        {error}
        <button type="button" className="ml-2 underline" disabled={busy} onClick={() => {
          setError('')
          setSettings(null)
          setDraft(null)
          setReload(value => value + 1)
        }}>Recarregar configuração</button>
      </Alert>}
      {saved && <Alert variant="success" className="mb-4">
        {unit.hasLayout ? 'Modelo salvo para todos os médicos de ' : 'Formato original restaurado para '}{unit.name}.
      </Alert>}
      {!editable && <Alert variant="info" className="mb-4">
        Somente leitura. A edição exige permissão para alterar as configurações da unidade.
      </Alert>}
      {layout && settings ? (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card className="min-w-0 gap-5 p-4 sm:p-5">
            <Tabs value={side} onValueChange={value => setSide(value as Side)} className="gap-4">
              <TabsList className="w-full" aria-label="Área do laudo">
                <TabsTrigger value="header" disabled={busy}><PanelTop />Cabeçalho</TabsTrigger>
                <TabsTrigger value="footer" disabled={busy}><PanelBottom />Rodapé</TabsTrigger>
              </TabsList>
              {(['header', 'footer'] as const).map(key => (
                <TabsContent key={key} value={key}>
                  <ReportBandEditor side={key} band={layout[key]} disabled={!editable || busy}
                    onReading={setReading} onChange={band => change({ ...layout, [key]: band })} />
                </TabsContent>
              ))}
            </Tabs>
            {overflow && <Alert variant="error">
              O conteúdo do {overflow === 'header' ? 'cabeçalho' : 'rodapé'} não cabe na área. Aumente a largura ou a altura, ou reduza o texto.
            </Alert>}
            <p className="border-t pt-4 text-xs leading-5 text-muted-foreground">
              Deixe o texto e a imagem em branco para ocultar esta área.
            </p>
          </Card>
          <ReportLayoutPreview layout={layout} selected={side} onSelect={setSide}
            onOverflow={setOverflow} onChange={editable && !busy ? change : undefined} />
        </div>
      ) : !error && <p role="status" className="text-sm text-muted-foreground">Carregando modelo…</p>}
    </main>
  )
}
