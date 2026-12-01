import { Badge } from '@/components/ui/badge'

export function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Preparing: 'bg-blue-50 text-blue-700 border-blue-200',
    Ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Completed: 'bg-muted text-muted-foreground',
    Cancelled: 'bg-red-50 text-red-600 border-red-200',
  }
  return <Badge variant="secondary" className={cls[status] ?? cls.Pending}>{status}</Badge>
}

export function PaymentBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    Unpaid: 'bg-red-50 text-red-600 border-red-200',
    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Refunded: 'bg-muted text-muted-foreground',
  }
  return <Badge variant="secondary" className={cls[status] ?? cls.Unpaid}>{status}</Badge>
}
