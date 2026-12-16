import { useState, type ReactNode } from 'react'
import type { PhysicianSignatureImage } from '../physician-signature-api'

interface SignatureBlockProps {
  name: string
  crm: string
  image?: PhysicianSignatureImage
  onImageReady?: (id: string | null) => void
  children: ReactNode
}

export function DocumentSignatureBlock({ name, crm, image, onImageReady, children }: SignatureBlockProps) {
  const [failedId, setFailedId] = useState<string | null>(null)
  return (
    <div className="report-physician-signature text-sm">
      {image && (
        <img key={image.id} src={image.dataUrl} alt={`Assinatura de ${name}`} className="bg-white"
          onLoad={() => { setFailedId(null); onImageReady?.(image.id) }}
          onError={() => { setFailedId(image.id); onImageReady?.(null) }} />
      )}
      {image && failedId === image.id && (
        <p role="alert" className="report-editor-chrome mt-4 text-destructive">
          Não foi possível carregar a assinatura para impressão. Atualize a página.
        </p>
      )}
      <p className="mt-2 font-bold">{/^CRM\b/i.test(crm) ? crm : `CRM ${crm}`}</p>
      <p className="mt-1">{name}</p>
      {children}
    </div>
  )
}
