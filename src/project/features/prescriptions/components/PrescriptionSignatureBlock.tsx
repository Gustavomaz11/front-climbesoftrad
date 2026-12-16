import { DocumentSignatureBlock } from '../../physicians/components/DocumentSignatureBlock'
import type { PrescriptionSignature } from '../prescription.types'

export const PrescriptionSignatureBlock = ({
  signature,
  signatureText,
  onImageReady,
}: {
  signature: PrescriptionSignature
  signatureText?: string
  onImageReady?: (id: string | null) => void
}) => (
  <DocumentSignatureBlock name={signature.name} crm={signature.crm} image={signature.image} onImageReady={onImageReady}>
    <p className="mt-1 text-muted-foreground">{signature.specialty}</p>
    {signatureText && <p className="mt-2 whitespace-pre-line text-muted-foreground">{signatureText}</p>}
    <p className="mt-2 text-xs text-muted-foreground">
      Assinada em {new Date(signature.signedAt).toLocaleString('pt-BR')}
      {!signature.image && ' · Registro anterior sem imagem'}
    </p>
  </DocumentSignatureBlock>
)
