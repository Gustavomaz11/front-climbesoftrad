import { useEffect, useState } from 'react'
import { LoaderCircle, PanelBottom, PanelTop, Save, UsersRound } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeading } from '@/portal/PageHeading'
import { Alert } from '../../components/ui/Alert'
import { useAuthentication } from '../auth/auth-context'
import { HttpResponseError } from '../auth/auth-http-client'
import { hasPermission } from '../auth/auth.types'
import { printableWidthMm } from '../reports/report-layout'
import { getPresentationSettings, saveReportLayout } from './company-api'
import type { PresentationSettings, ReportPdfLayout } from './company.types'
import { ReportBandEditor } from './components/ReportBandEditor'
import { ReportLayoutPreview } from './components/ReportLayoutPreview'

type Side = keyof ReportPdfLayout

function companyLayout({ company }: PresentationSettings): ReportPdfLayout {
  const { reportLayout, headerText, footerText } = company.presentation
  return reportLayout ?? {
    header: { widthMm: printableWidthMm, heightMm: 30, text: headerText ?? '' },
    footer: { widthMm: printableWidthMm, heightMm: 20, text: footerText ?? '' },
  }
}

export function ReportLayoutPage() {
  const { user } = useAuthentication()
  if (!user?.activeCompany || !hasPermission(user, 'company.settings.view')) return <Navigate to="/dashboard" replace />
  return <LayoutEditor key={user.activeCompany.id} company={user.activeCompany.name}
    editable={user.activeCompany.allUnits && hasPermission(user, 'company.settings.manage')} />
}

function LayoutEditor({ company, editable }: { company: string; editable: boolean }) {
  const [reload, setReload] = useState(0)
  const [settings, setSettings] = useState<PresentationSettings | null>(null)
  const [draft, setDraft] = useState<ReportPdfLayout | null>(null)
  const layout = draft ?? (settings && companyLayout(settings))
  const [side, setSide] = useState<Side>('header')
  const [overflow, setOverflow] = useState<Side | null>(null)
  const [saving, setSaving] = useState(false)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    void getPresentationSettings().then(data => {
      if (!active) return
      setSettings(data)
    }).catch(() => {
      if (active) setError('Não foi possível carregar o modelo do laudo.')
    })
    return () => { active = false }
  }, [reload])

  const busy = saving || reading
  const change = (value: ReportPdfLayout | null) => {
    setDraft(value)
    setError('')
    setSaved(false)
  }
  const save = async () => {
    if (!editable || busy || !draft || !settings || overflow) return
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const result = await saveReportLayout(settings.company.version, draft)
      setSettings(result)
      setDraft(null)
      setSaved(true)
    } catch (reason) {
      const status = reason instanceof HttpResponseError ? reason.status : null
      setError(status === 409 ? 'Outra pessoa alterou o modelo. Recarregue a configuração antes de editar.'
        : status === 400 || status === 413 ? 'Confira o tamanho e o formato das imagens antes de salvar.'
        : 'Não foi possível salvar. Confira sua conexão e a permissão para alterar a empresa.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1360px]">
      <PageHeading eyebrow="Gestão" title="PDF do laudo"
        description="Personalize o cabeçalho e o rodapé que se repetem em todas as páginas do laudo."
        actions={editable && <>
          <Button variant="outline" disabled={busy || !draft} onClick={() => change(null)}>
            Descartar alterações
          </Button>
          <Button disabled={busy || !draft || Boolean(overflow)} onClick={() => void save()}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            {saving ? 'Salvando…' : 'Salvar para todos'}
          </Button>
        </>} />
      {error && <Alert variant="error" className="mb-4">
        {error}
        <button type="button" className="ml-2 underline" disabled={busy} onClick={() => {
          setError('')
          setSettings(null)
          setDraft(null)
          setReload(value => value + 1)
        }}>Recarregar configuração</button>
      </Alert>}
      {saved && <Alert variant="success" className="mb-4">Modelo salvo para todos os médicos e unidades de {company}.</Alert>}
      {!editable && <Alert variant="info" className="mb-4">
        Somente leitura. A edição exige permissão para alterar as configurações da empresa e acesso a todas as unidades.
      </Alert>}
      {layout && settings ? (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card className="min-w-0 gap-5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-primary/10 p-2 text-primary"><UsersRound className="size-4" /></div>
              <div>
                <h2 className="text-sm font-semibold">{company}</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  O modelo vale para todos os médicos e unidades. Laudos já assinados mantêm a versão original.
                </p>
              </div>
            </div>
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
