import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { getOwnSignature, type PhysicianSignatureImage } from '../physician-signature-api'

type SignatureProps = {
  kind: 'report' | 'prescription'
  open: boolean; busy: boolean; error: string; patientName?: string; onClose: () => void; onSign: (signatureId: string) => void
}
export const DocumentSignatureModal = (props: SignatureProps) => props.open ? <SignatureConfirmation {...props} /> : null
const SignatureConfirmation = ({ kind, busy, error, patientName, onClose, onSign }: SignatureProps) => {
  const prescription = kind === 'prescription'
  const [signature, setSignature] = useState<PhysicianSignatureImage | null>(null)
  const [confirmed, setConfirmed] = useState(false), [imageReady, setImageReady] = useState(false), [loadError, setLoadError] = useState('')
  useEffect(() => {
    let active = true
    void getOwnSignature().then(result => {
      if (!active) return
      setSignature(result.signature)
      if (!result.signature) setLoadError('Cadastre a imagem da sua assinatura no perfil médico antes de assinar.')
    }).catch(() => { if (active) setLoadError('Não foi possível carregar sua assinatura. Feche e tente novamente.') })
    return () => { active = false }
  }, [])
  return <Modal open title={prescription ? 'Assinar prescrição médica' : 'Assinar e finalizar laudo'}
    description={prescription
      ? 'A prescrição assinada acompanhará o laudo no envio ao hospital. Se editar o conteúdo, assine novamente.'
      : 'Confira o texto e confirme a aplicação da sua assinatura. A versão finalizada ficará pronta para envio ao hospital.'}
    onClose={onClose} dismissible={!busy}>
    <p className="mt-4 text-sm font-semibold">{patientName}</p>
    <p className="mt-1 text-sm text-muted-foreground">Sua assinatura, seu nome e seu CRM aparecerão abaixo do texto.</p>
    {signature ? (
      <div className="my-5 rounded-xl border border-border bg-white p-4">
        <img src={signature.dataUrl} alt={prescription ? 'Assinatura que será aplicada à prescrição' : 'Assinatura que será aplicada ao laudo'}
          className="mx-auto h-20 w-60 object-contain" onLoad={() => setImageReady(true)}
          onError={() => { setImageReady(false); setLoadError('Não foi possível exibir a assinatura.') }} />
      </div>
    ) : !loadError && <p role="status" className="my-5 text-sm">Carregando assinatura…</p>}
    <label className="mt-4 flex items-start gap-3 text-sm font-semibold text-muted-foreground">
      <input type="checkbox" className="mt-1" checked={confirmed} disabled={busy || !imageReady} onChange={event => setConfirmed(event.target.checked)} />
      {prescription ? 'Confirmo a aplicação da minha assinatura nesta prescrição.' : 'Confirmo a aplicação da minha assinatura e a finalização deste laudo.'}
    </label>
    <p className="mt-3 text-xs text-muted-foreground">Assinatura em imagem, registrada com seu usuário. Esta ação não aplica assinatura digital por certificado.</p>
    {(loadError || error) && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{loadError || error}</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      <Button variant="outline" disabled={busy} onClick={onClose}>Continuar editando</Button>
      <Button disabled={busy || !confirmed || !imageReady || !signature} onClick={() => { if (signature) onSign(signature.id) }}>
        {busy ? 'Assinando…' : prescription ? 'Assinar prescrição' : 'Assinar e finalizar'}
      </Button>
    </div>
  </Modal>
}
