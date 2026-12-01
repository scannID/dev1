import { useEffect, useState } from 'react'
import { Building2, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import type { PortfolioEntry } from '../types'
import { money } from './format'

const PORTFOLIO_PAGE_SIZE_OPTIONS = [8, 16, 24, 50] as const

export function PortfolioList({
  portfolio,
  onSelect,
  onAddProperty,
}: {
  portfolio: PortfolioEntry[]
  onSelect: (id: string, role: string) => void
  onAddProperty: () => void
}) {
  const [pageSize, setPageSize] = useState<number>(8)
  const [page, setPage] = useState(0)

  // Reset to page 0 whenever the portfolio or page size changes
  useEffect(() => { setPage(0) }, [portfolio.length, pageSize])

  if (portfolio.length === 0) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--muted-foreground)' }}>
        <Building2 size={36} style={{ opacity: 0.3, marginBottom: 12 }} />
        <p style={{ marginTop: 0, fontSize: 14 }}>No properties yet.</p>
        <button type="button" onClick={onAddProperty} style={{ marginTop: 16, padding: '8px 18px', borderRadius: 8, border: 'none', background: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
          Add property
        </button>
      </div>
    )
  }

  const totalPages = Math.max(1, Math.ceil(portfolio.length / pageSize))
  const safePage = Math.min(page, totalPages - 1)
  const pageItems = portfolio.slice(safePage * pageSize, safePage * pageSize + pageSize)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Properties</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{portfolio.length} {portfolio.length === 1 ? 'property' : 'properties'}</p>
        </div>
        <button type="button" onClick={onAddProperty} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Plus size={14} /> Add property
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-border">
              <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Property</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">City</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Units</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Occupied</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Collected</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Overdue</TableHead>
              <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageItems.map((p) => (
              <TableRow
                key={p.propertyId}
                className="border-b border-border hover:bg-muted/40 cursor-pointer"
                onClick={() => onSelect(p.propertyId, p.role)}
              >
                <TableCell className="pl-5 py-3">
                  <p className="text-sm font-medium text-foreground">{p.propertyName}</p>
                </TableCell>
                <TableCell className="text-sm text-foreground">{p.city || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-sm text-foreground">{p.totalUnits}</TableCell>
                <TableCell className="text-sm text-foreground">{p.occupiedUnits}</TableCell>
                <TableCell className="text-sm font-mono font-medium text-foreground">{p.totalCollectedThisMonth > 0 ? money(p.totalCollectedThisMonth, p.currency) : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>
                  {p.overdueCount > 0
                    ? <span style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', background: '#dc262618', border: '1px solid #dc262633', borderRadius: 5, padding: '2px 7px' }}>! {p.overdueCount}</span>
                    : <span className="text-xs text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="pr-5">
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', background: 'var(--muted)', borderRadius: 5, padding: '2px 7px' }}>{p.role}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* ── Pagination footer ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
        {/* Page size selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted-foreground)' }}>
          <span>Show</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            style={{
              fontSize: 12, padding: '2px 6px', borderRadius: 6,
              border: '1px solid var(--border)', background: 'var(--card)',
              color: 'var(--foreground)', cursor: 'pointer',
            }}
          >
            {PORTFOLIO_PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span>per page</span>
        </div>

        {/* Prev / Next */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--muted-foreground)' }}>
            <span>
              {safePage * pageSize + 1}–{Math.min((safePage + 1) * pageSize, portfolio.length)} of {portfolio.length}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 28, height: 28, borderRadius: 6,
                  border: '1px solid var(--border)', background: 'var(--card)',
                  cursor: safePage === 0 ? 'not-allowed' : 'pointer',
                  opacity: safePage === 0 ? 0.4 : 1,
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 28, height: 28, borderRadius: 6,
                  border: '1px solid var(--border)', background: 'var(--card)',
                  cursor: safePage >= totalPages - 1 ? 'not-allowed' : 'pointer',
                  opacity: safePage >= totalPages - 1 ? 0.4 : 1,
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
