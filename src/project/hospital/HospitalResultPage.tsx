import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { getHospitalResult, type HospitalResultDocument } from '../features/reports/completed-report'
import { HospitalResultDocuments } from './HospitalResultDocuments'

export default function HospitalResultPage() {
  const { id = '' } = useParams()
  return <Result key={id} id={id} />
}

function Result({ id }: { id: string }) {
  const navigate = useNavigate()
  const [document, setDocument] = useState<HospitalResultDocument | null>(null),
    [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    void getHospitalResult(id)
      .then((result) => {
        if (active) setDocument(result)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [id])
  if (error)
    return (
      <main className="p-8">
        <p role="alert">Laudo indisponível para este hospital ou ainda não enviado.</p>
        <Button className="mt-4" onClick={() => navigate('/results')}>
          Voltar aos laudos recebidos
        </Button>
      </main>
    )
  return document ? (
    <HospitalResultDocuments document={document} onBack={() => navigate('/results')} />
  ) : (
    <p role="status" className="p-8">
      Carregando laudo…
    </p>
  )
}
