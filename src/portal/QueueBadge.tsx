import { cn } from '@/lib/utils'

export const queueHighlight = 'bg-blue-500/10 text-blue-700 hover:bg-blue-500/15 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200'

export const QueueBadge = ({ count, sidebar = false }: { count: number; sidebar?: boolean }) => {
  if (!count) return null
  return (
    <strong className={cn('inline-flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[11px] leading-5 font-semibold text-white tabular-nums',
      sidebar && 'ml-auto group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:top-0 group-data-[collapsible=icon]:right-0 group-data-[collapsible=icon]:min-w-4 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:text-[10px] group-data-[collapsible=icon]:leading-4')}>
      {count}
    </strong>
  )
}
