import { Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function OrderActionMenu({
  onViewDetails,
}: {
  onViewDetails: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="View order details"
      onClick={onViewDetails} className={undefined}    >
      <Eye className="size-4" />
    </Button>
  )
}
