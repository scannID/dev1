import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PaginationResult } from '../hooks/usePagination'

type PaginationBarProps = {
  pagination: Pick<
    PaginationResult<unknown>,
    | 'page'
    | 'pageSize'
    | 'totalPages'
    | 'totalItems'
    | 'firstItem'
    | 'lastItem'
    | 'pageSizeOptions'
    | 'setPage'
    | 'setPageSize'
  >
  className?: string
  hideWhenEmpty?: boolean
}

function pageButtons(current: number, total: number): (number | '…')[] {
  return Array.from({ length: total }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === total || Math.abs(p - current) <= 1)
    .reduce<(number | '…')[]>((acc, p, i, arr) => {
      if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push('…')
      acc.push(p)
      return acc
    }, [])
}

export function PaginationBar({
  pagination,
  className = '',
  hideWhenEmpty = true,
}: PaginationBarProps) {
  const {
    page,
    pageSize,
    totalPages,
    totalItems,
    firstItem,
    lastItem,
    pageSizeOptions,
    setPage,
    setPageSize,
  } = pagination

  if (hideWhenEmpty && totalItems === 0) return null

  return (
    <nav
      className={`pagination-bar ${className}`.trim()}
      aria-label="Pagination"
      style={{
        display: 'flex',
        flexDirection: 'row',
        flexWrap: 'nowrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 16,
        width: '100%',
        boxSizing: 'border-box',
        padding: '16px 24px',
        borderTop: '1px solid var(--border)',
        marginLeft: 'auto',
      }}
    >
      <p
        className="pagination-bar-summary"
        aria-live="polite"
        style={{
          margin: 0,
          fontSize: 12,
          color: 'var(--muted-foreground)',
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {totalItems === 0 ? 'No items' : `${firstItem}–${lastItem} of ${totalItems}`}
      </p>

      <label
        className="pagination-bar-size"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--muted-foreground)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        <span>Per page</span>
        <select
          className="pagination-bar-size-select"
          value={pageSize}
          aria-label="Items per page"
          onChange={(e) => setPageSize(Number(e.target.value))}
          style={{
            height: 28,
            minWidth: 64,
            padding: '0 8px',
            borderRadius: 6,
            border: '1px solid var(--border)',
            background: 'var(--card)',
            color: 'var(--foreground)',
            fontSize: 12,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            cursor: 'pointer',
          }}
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>

      <div
        className="pagination-bar-nav"
        role="group"
        aria-label="Page navigation"
        style={{
          display: 'flex',
          flexDirection: 'row',
          flexWrap: 'nowrap',
          alignItems: 'center',
          gap: 8,
          flexShrink: 0,
          marginLeft: 4,
        }}
      >
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={page <= 1}
          aria-label="Previous page"
          onClick={() => setPage(page - 1)}
          style={{ marginRight: 6 }}
        >
          <ChevronLeft />
        </Button>

        {totalPages > 1 &&
          pageButtons(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span
                key={`e-${i}`}
                className="pagination-bar-ellipsis"
                aria-hidden
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 16,
                  padding: '0 4px',
                  color: 'var(--muted-foreground)',
                  fontSize: 12,
                  userSelect: 'none',
                }}
              >
                …
              </span>
            ) : (
              <Button
                key={p}
                type="button"
                variant={p === page ? 'default' : 'outline'}
                size="icon-sm"
                aria-label={`Page ${p}`}
                aria-current={p === page ? 'page' : undefined}
                onClick={() => setPage(p as number)}
              >
                {p}
              </Button>
            ),
          )}

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={page >= totalPages}
          aria-label="Next page"
          onClick={() => setPage(page + 1)}
          style={{ marginLeft: 6 }}
        >
          <ChevronRight />
        </Button>
      </div>
    </nav>
  )
}
