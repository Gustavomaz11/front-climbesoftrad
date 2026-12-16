import {useCallback,useEffect,useRef,useState} from 'react'
import {recordReportActivity} from './report-lifecycle-api'

type PrintActivity = 'PRINT_REQUESTED' | 'EXPORT_REQUESTED'

export const useAuditedReportPrint=(versionId:string,ready:boolean,documentKind?:'PRESCRIPTION')=>{
  const record = useCallback((activity: PrintActivity) => recordReportActivity(versionId, activity, documentKind),
    [versionId, documentKind])
  return useAuditedDocumentPrint(ready, record)
}

export function useAuditedDocumentPrint(ready: boolean, record: (activity: PrintActivity) => Promise<unknown>) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const current = useRef<typeof record | null>(null)
  useEffect(() => {
    current.current = ready ? record : null
    return () => { current.current = null }
  }, [ready, record])
  const print=useCallback(async(activity:PrintActivity='PRINT_REQUESTED')=>{
    if(!ready||busy)return
    setBusy(true);setError('')
    try{
      await record(activity)
      if (current.current !== record) return
      document.documentElement.dataset.reportPrintAuthorized='true'
      window.print()
    }catch{setError('Não foi possível registrar a impressão. Confira a versão do documento e a conexão e tente novamente.')}
    finally{delete document.documentElement.dataset.reportPrintAuthorized;setBusy(false)}
  },[record,ready,busy])
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='p'){event.preventDefault();void print()}}
    window.addEventListener('keydown',key)
    return()=>{window.removeEventListener('keydown',key);delete document.documentElement.dataset.reportPrintAuthorized}
  },[print])
  return {print,busy,error}
}
