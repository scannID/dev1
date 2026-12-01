import type { StatementResponse } from '../types'

/** Client-side statement output: printable HTML (save as PDF) and CSV download. */

function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const n = (v: number) => v.toLocaleString()

export function buildStatementHtml(s: StatementResponse): string {
  const rows = s.rows
    .map(
      (r) => `<tr>
        <td>${esc(r.date ?? '')}</td>
        <td>${esc(r.type)}</td>
        <td>${esc(r.unitNumber)}</td>
        <td>${esc(r.tenantName)}</td>
        <td>${esc(r.description)}${r.reference ? ` <small>(${esc(r.reference)})</small>` : ''}</td>
        <td class="num">${r.debit ? n(r.debit) : ''}</td>
        <td class="num">${r.credit ? n(r.credit) : ''}</td>
        <td>${esc(r.status ?? '')}</td>
      </tr>`,
    )
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Statement ${esc(s.propertyName)} ${esc(s.period)}</title>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:32px;font-size:12px}
  h1{margin:0 0 2px;font-size:20px} .muted{color:#666;margin:0 0 18px}
  .totals{display:flex;gap:12px;margin-bottom:18px}
  .totals div{flex:1;border:1px solid #ddd;border-radius:8px;padding:8px 12px}
  .totals b{display:block;font-size:16px;margin-top:2px}
  table{width:100%;border-collapse:collapse} th,td{padding:6px 8px;border-bottom:1px solid #e5e5e5;text-align:left;vertical-align:top}
  th{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#666} .num{text-align:right;font-variant-numeric:tabular-nums}
  @media print{body{margin:12mm}}
</style></head><body>
<h1>${esc(s.propertyName)} — Statement ${esc(s.period)}</h1>
<p class="muted">Generated ${esc(new Date(s.generatedAt).toLocaleString())} · ${esc(s.currency)}</p>
<div class="totals">
  <div>Total charged<b>${n(s.totalCharged)} ${esc(s.currency)}</b></div>
  <div>Total paid<b>${n(s.totalPaid)} ${esc(s.currency)}</b></div>
  <div>Balance<b>${n(s.balance)} ${esc(s.currency)}</b></div>
</div>
<table><thead><tr><th>Date</th><th>Type</th><th>Unit</th><th>Tenant</th><th>Description</th><th class="num">Charged</th><th class="num">Paid</th><th>Status</th></tr></thead>
<tbody>${rows || '<tr><td colspan="8">No activity for this period.</td></tr>'}</tbody></table>
</body></html>`
}

/** Prints via a hidden iframe (no popup blocker issues); the browser print dialog offers "Save as PDF". */
export function printStatement(s: StatementResponse): void {
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(iframe)
  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  if (!doc || !win) {
    iframe.remove()
    throw new Error('Could not open print preview')
  }
  doc.open()
  doc.write(buildStatementHtml(s))
  doc.close()
  const cleanup = () => window.setTimeout(() => iframe.remove(), 1000)
  win.addEventListener('afterprint', cleanup)
  window.setTimeout(() => {
    win.focus()
    win.print()
  }, 150)
  window.setTimeout(cleanup, 120_000)
}

function csvCell(v: unknown): string {
  const t = String(v ?? '')
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

export function statementToCsv(s: StatementResponse): string {
  const lines = [['Date', 'Type', 'Unit', 'Tenant', 'Description', 'Charged', 'Paid', 'Reference', 'Status'].join(',')]
  for (const r of s.rows) {
    lines.push(
      [r.date ?? '', r.type, r.unitNumber, r.tenantName, r.description, r.debit, r.credit, r.reference ?? '', r.status ?? '']
        .map(csvCell)
        .join(','),
    )
  }
  lines.push(['', '', '', '', 'TOTAL', s.totalCharged, s.totalPaid, '', `Balance ${s.balance}`].map(csvCell).join(','))
  return lines.join('\n')
}

export function downloadStatementCsv(s: StatementResponse): void {
  const blob = new Blob(['\uFEFF' + statementToCsv(s)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${s.propertyName.replace(/[^a-zA-Z0-9_-]/g, '_')}_statement_${s.period}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
