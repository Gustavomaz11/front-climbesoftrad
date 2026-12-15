import { ClipboardPenLine, Download, Eye, FilePenLine, History, MessageSquareText, MoreHorizontal, Paperclip, Send, SendHorizontal } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface ExamActionsMenuProps {
  patientName: string
  commentCount: number
  documentCount?: number
  priorExamCount?: number
  hasImages: boolean
  onAction: (action: string) => void
  permissions: string[]
  isAdmin?: boolean
  canSendReport?: boolean
  canRequestPriorExams?: boolean
  isPriorExam?: boolean
  hasSignedReport?: boolean
}

const countLabel = (count: number) => count > 99 ? '99+' : count

export const ExamActionsMenu = ({
  patientName, commentCount, documentCount = 0, priorExamCount = 0, hasImages,
  onAction, permissions, isAdmin, canSendReport, canRequestPriorExams, isPriorExam, hasSignedReport,
}: ExamActionsMenuProps) => {
  const allowed = (permission: string) => isAdmin || permissions.includes(permission)
  const files = allowed('attachments.view') ? [
    { label: 'Documentos do Exame', icon: Paperclip, count: documentCount,
      color: 'bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-300' },
    { label: 'Exames Anteriores', icon: History, count: priorExamCount,
      color: 'bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300' },
  ] : []
  const actions = isPriorExam ? [
    { label: 'Consultar laudo anterior', icon: Eye, show: hasSignedReport && allowed('reports.view') },
    { label: 'Consultar prescrição anterior', icon: Eye, show: allowed('prescriptions.view') },
  ] : [
    { label: 'Enviar laudo ao hospital', icon: Send, show: canSendReport && allowed('reports.deliver') },
    { label: 'Abrir laudário', icon: FilePenLine, show: allowed('reports.view') },
    { label: 'Prescrição Médica', icon: ClipboardPenLine, show: allowed('prescriptions.view') },
    { label: 'Inserir comentário', icon: MessageSquareText, show: allowed('comments.create') },
    { label: 'Anexar arquivos', icon: Paperclip, show: allowed('attachments.upload') },
    { label: 'Solicitar Exames Anteriores', icon: SendHorizontal, show: canRequestPriorExams && allowed('comparatives.manage') },
  ]
  const itemStyle = 'gap-3 rounded-md px-3 py-2.5 text-xs'
  return <div className="flex items-center justify-end gap-1">
    {files.map(({ label, icon: Icon, count, color }) => count > 0 && (
      <button key={label} type="button" title={`${label} · ${count}`}
        aria-label={`${label} de ${patientName} (${count})`} onClick={() => onAction(label)}
        className={cn('inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-ring', color)}>
        <Icon aria-hidden="true" className="size-3.5" />{countLabel(count)}
      </button>
    ))}
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={'Ações do exame de ' + patientName} className="relative size-8 text-muted-foreground">
          <MoreHorizontal className="size-4" />
          {commentCount > 0 && <span className="absolute -top-1 -right-1 rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{countLabel(commentCount)}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[100] w-64 space-y-0.5 p-1.5">
        {allowed('exams.view') && allowed('attachments.view') && (
          <DropdownMenuItem className={itemStyle} disabled={!hasImages} onSelect={() => onAction('Baixar Exame')}>
            <Download className="size-4" />Baixar Exame
            <span className="ml-auto text-[10px] text-muted-foreground">{hasImages ? 'DICOM' : 'Sem DICOM'}</span>
          </DropdownMenuItem>
        )}
        {actions.map(({ label, icon: Icon, show }) => show && (
          <DropdownMenuItem key={label} onSelect={() => onAction(label)} className={itemStyle}>
            <Icon className="size-4" /><span className="flex-1">{label}</span>
            {label === 'Inserir comentário' && commentCount > 0 && <Badge variant="secondary" className="text-[10px]">{commentCount}</Badge>}
          </DropdownMenuItem>
        ))}
        {files.map(({ label, icon: Icon, count, color }) => (
          <DropdownMenuItem key={label} onSelect={() => onAction(label)} className={cn(itemStyle, count > 0 && [color, 'font-semibold'])}>
            <Icon className="size-4" /><span className="flex-1">{label}</span>
            {count > 0 && <Badge variant="outline" className="border-current/30 text-[10px] text-inherit">{count}</Badge>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
}
