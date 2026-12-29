import { useCallback, useEffect, useState } from 'react'
import { Download, FileSpreadsheet, FileText, IndianRupee, RefreshCw, TrendingUp, Users } from 'lucide-react'
import { STUDIO_INFO } from '../data.js'

const inr = val => `₹${Number(val || 0).toLocaleString('en-IN')}`

export default function FinanceTab({ onNotify, onError, refreshKey }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [exporting, setExporting] = useState('')

  const loadFinance = useCallback(async (customFrom, customTo) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (customFrom) params.set('from', customFrom)
      if (customTo) params.set('to', customTo)
      const res = await fetch(`/api/admin/finance?${params.toString()}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Could not load finance report')
      setData(json)
      if (!customFrom && json.range?.from) setFrom(json.range.from)
      if (!customTo && json.range?.to) setTo(json.range.to)
    } catch (err) {
      onError?.(err.message)
    } finally {
      setLoading(false)
    }
  }, [onError])

  useEffect(() => {
    loadFinance(from || undefined, to || undefined)
  }, [refreshKey])

  const applyPreset = preset => {
    if (!data) return
    let f = data.today_ist
    let t = data.today_ist
    if (preset === 'this_week') {
      f = data.week_bounds.this_week_start
      t = data.today_ist
    } else if (preset === 'last_week') {
      f = data.week_bounds.last_week_start
      t = data.week_bounds.last_week_end
    } else if (preset === 'this_month') {
      f = data.month_bounds.this_month_start
      t = data.today_ist
    } else if (preset === 'last_month') {
      f = data.month_bounds.last_month_start
      t = data.month_bounds.last_month_end
    }
    setFrom(f)
    setTo(t)
    loadFinance(f, t)
  }

  const downloadExcel = async () => {
    if (!data) return
    setExporting('excel')
    try {
      const { default: writeXlsxFile } = await import('write-excel-file/browser')
      const p = data.periods
      const bold = { fontWeight: 'bold' }
      const summaryData = [
        [
          { value: 'Period', fontWeight: 'bold' },
          { value: 'Date Range', fontWeight: 'bold' },
          { value: 'Clients', fontWeight: 'bold' },
          { value: 'Paid Count', fontWeight: 'bold' },
          { value: 'Collected (INR)', fontWeight: 'bold' },
          { value: 'Pending (INR)', fontWeight: 'bold' },
        ],
        ...[
          ['Today (Daily)', data.today_ist, p.daily],
          ['This Week', `${data.week_bounds.this_week_start} to ${data.today_ist}`, p.this_week],
          ['Last Week', `${data.week_bounds.last_week_start} to ${data.week_bounds.last_week_end}`, p.last_week],
          ['This Month', `${data.month_bounds.this_month_start} to ${data.today_ist}`, p.this_month],
          ['Last Month', `${data.month_bounds.last_month_start} to ${data.month_bounds.last_month_end}`, p.last_month],
          ['Selected Report Range', `${data.range.from} to ${data.range.to}`, p.range],
        ].map(([label, rangeStr, stats]) => [
          { value: label, ...bold },
          { value: rangeStr },
          { type: Number, value: stats.clients },
          { type: Number, value: stats.paid_count },
          { type: Number, value: stats.collected_inr },
          { type: Number, value: stats.pending_inr },
        ]),
      ]

      const txHeader = [
        { value: 'Date', fontWeight: 'bold' },
        { value: 'Time', fontWeight: 'bold' },
        { value: 'Ref Code', fontWeight: 'bold' },
        { value: 'Client Name', fontWeight: 'bold' },
        { value: 'Phone', fontWeight: 'bold' },
        { value: 'Type', fontWeight: 'bold' },
        { value: 'Services', fontWeight: 'bold' },
        { value: 'Status', fontWeight: 'bold' },
        { value: 'Payment', fontWeight: 'bold' },
        { value: 'Mode', fontWeight: 'bold' },
        { value: 'Estimated (INR)', fontWeight: 'bold' },
        { value: 'Collected (INR)', fontWeight: 'bold' },
      ]
      const txBody = data.transactions.length
        ? data.transactions.map(r => [
            { value: r.date },
            { value: r.time },
            { value: r.reference_code },
            { value: r.customer_name },
            { value: r.phone },
            { value: r.inquiry_type.replace('_', ' ') },
            { value: r.services },
            { value: r.status },
            { value: r.payment_status },
            { value: r.payment_mode.toUpperCase() },
            { type: Number, value: r.estimated_total_inr },
            { type: Number, value: r.collected_inr },
          ])
        : [[{ value: 'No transactions in selected date range.' }]]

      await writeXlsxFile([summaryData, [txHeader, ...txBody]], {
        sheets: ['Summary', 'Transactions'],
        columns: [
          [{ width: 22 }, { width: 26 }, { width: 10 }, { width: 12 }, { width: 16 }, { width: 14 }],
          [{ width: 12 }, { width: 10 }, { width: 16 }, { width: 20 }, { width: 14 }, { width: 14 }, { width: 30 }, { width: 12 }, { width: 12 }, { width: 10 }, { width: 16 }, { width: 16 }],
        ],
        fileName: `HappyNails-Finance-${data.range.from}-to-${data.range.to}.xlsx`,
      })
      onNotify?.('Excel report downloaded!')
    } catch (err) {
      onError?.(`Excel export failed: ${err.message}`)
    } finally {
      setExporting('')
    }
  }

  const downloadPDF = async () => {
    if (!data) return
    setExporting('pdf')
    try {
      const [{ jsPDF }, autoTableMod] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])
      const autoTable = autoTableMod.default || autoTableMod
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
      const p = data.periods

      // Header Banner
      doc.setFillColor(26, 21, 23)
      doc.rect(0, 0, 595, 86, 'F')
      doc.setTextColor(252, 249, 245)
      doc.setFontSize(20)
      doc.text('Happy Nails by Ayushi', 40, 38)
      doc.setFontSize(9.5)
      doc.setTextColor(217, 192, 154)
      doc.text('FINANCE & REVENUE STATEMENT (INR)', 40, 54)
      doc.setTextColor(220, 212, 200)
      doc.setFontSize(8.5)
      doc.text(`${STUDIO_INFO.address}  |  +91 ${STUDIO_INFO.phone}`, 40, 70)

      // Period Summary Title
      doc.setTextColor(26, 21, 23)
      doc.setFontSize(11)
      doc.text(`Report Range: ${data.range.from} to ${data.range.to}  (Generated: ${data.today_ist})`, 40, 114)

      // KPI Summary Table
      autoTable(doc, {
        startY: 126,
        head: [['Period', 'Clients', 'Paid', 'Collected (INR)', 'Pending (INR)']],
        body: [
          ['Today (Daily)', p.daily.clients, p.daily.paid_count, `Rs. ${p.daily.collected_inr.toLocaleString('en-IN')}`, `Rs. ${p.daily.pending_inr.toLocaleString('en-IN')}`],
          ['This Week', p.this_week.clients, p.this_week.paid_count, `Rs. ${p.this_week.collected_inr.toLocaleString('en-IN')}`, `Rs. ${p.this_week.pending_inr.toLocaleString('en-IN')}`],
          ['Last Week', p.last_week.clients, p.last_week.paid_count, `Rs. ${p.last_week.collected_inr.toLocaleString('en-IN')}`, `Rs. ${p.last_week.pending_inr.toLocaleString('en-IN')}`],
          ['This Month', p.this_month.clients, p.this_month.paid_count, `Rs. ${p.this_month.collected_inr.toLocaleString('en-IN')}`, `Rs. ${p.this_month.pending_inr.toLocaleString('en-IN')}`],
          ['Last Month', p.last_month.clients, p.last_month.paid_count, `Rs. ${p.last_month.collected_inr.toLocaleString('en-IN')}`, `Rs. ${p.last_month.pending_inr.toLocaleString('en-IN')}`],
          ['Selected Range', p.range.clients, p.range.paid_count, `Rs. ${p.range.collected_inr.toLocaleString('en-IN')}`, `Rs. ${p.range.pending_inr.toLocaleString('en-IN')}`],
        ],
        headStyles: { fillColor: [26, 21, 23], textColor: [252, 249, 245] },
        styles: { fontSize: 9, cellPadding: 6 },
        theme: 'striped',
      })

      // Detailed Transactions Table
      const afterKpi = doc.lastAutoTable.finalY + 22
      doc.setFontSize(11)
      doc.text(`Transactions (${data.transactions.length})`, 40, afterKpi)

      autoTable(doc, {
        startY: afterKpi + 8,
        head: [['Date', 'Ref', 'Client', 'Type', 'Status', 'Payment', 'Mode', 'Collected']],
        body: data.transactions.map(r => [
          r.date,
          r.reference_code,
          r.customer_name,
          r.inquiry_type.replace('_', ' '),
          r.status,
          r.payment_status,
          r.payment_mode.toUpperCase(),
          `Rs. ${r.collected_inr.toLocaleString('en-IN')}`,
        ]),
        headStyles: { fillColor: [184, 139, 74], textColor: [255, 255, 255] },
        styles: { fontSize: 8, cellPadding: 4 },
        theme: 'grid',
      })

      // Footer on every page
      const pageCount = doc.internal.getNumberOfPages()
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(120)
        doc.text(
          `Happy Nails by Ayushi  |  Developed & handled by ShristiCodex  |  Page ${i} of ${pageCount}`,
          40,
          doc.internal.pageSize.getHeight() - 24
        )
      }

      doc.save(`HappyNails-Finance-${data.range.from}-to-${data.range.to}.pdf`)
      onNotify?.('PDF report downloaded!')
    } catch (err) {
      onError?.(`PDF export failed: ${err.message}`)
    } finally {
      setExporting('')
    }
  }

  const p = data?.periods

  return (
    <section className="admin-stack">
      <div className="admin-sec-head-row">
        <div>
          <h2><IndianRupee size={19} /> Finance &amp; Revenue</h2>
          <p className="muted">Daily, weekly &amp; monthly client counts and collected revenue (IST).</p>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => loadFinance(from || undefined, to || undefined)}
          aria-label="Refresh finance"
        >
          <RefreshCw size={16} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {p && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label"><Users size={13} /> Today (Daily)</span>
            <strong className="kpi-value">{inr(p.daily.collected_inr)}</strong>
            <span className="kpi-sub">{p.daily.clients} clients · {inr(p.daily.pending_inr)} pending</span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label"><TrendingUp size={13} /> This Week</span>
            <strong className="kpi-value">{inr(p.this_week.collected_inr)}</strong>
            <span className="kpi-sub">{p.this_week.clients} clients · Last wk: {inr(p.last_week.collected_inr)}</span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label"><IndianRupee size={13} /> This Month</span>
            <strong className="kpi-value">{inr(p.this_month.collected_inr)}</strong>
            <span className="kpi-sub">{p.this_month.clients} clients · {inr(p.this_month.pending_inr)} pending</span>
          </div>

          <div className="kpi-card highlight">
            <span className="kpi-label">Last Month Revenue</span>
            <strong className="kpi-value">{inr(p.last_month.collected_inr)}</strong>
            <span className="kpi-sub">{p.last_month.clients} clients · {p.last_month.paid_count} paid</span>
          </div>
        </div>
      )}

      <div className="admin-form-card">
        <h3><Download size={16} /> Custom Range &amp; Exports</h3>
        <div className="filter-pills compact">
          <button type="button" className="pill-btn" onClick={() => applyPreset('today')}>Today</button>
          <button type="button" className="pill-btn" onClick={() => applyPreset('this_week')}>This Week</button>
          <button type="button" className="pill-btn" onClick={() => applyPreset('last_week')}>Last Week</button>
          <button type="button" className="pill-btn" onClick={() => applyPreset('this_month')}>This Month</button>
          <button type="button" className="pill-btn" onClick={() => applyPreset('last_month')}>Last Month</button>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="fin-from">From Date</label>
            <input id="fin-from" type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="fin-to">To Date</label>
            <input id="fin-to" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} />
          </div>
        </div>

        <div className="admin-card-actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary sm"
            onClick={() => loadFinance(from, to)}
            disabled={loading}
          >
            Apply Range
          </button>
          <button
            type="button"
            className="btn-primary sm"
            onClick={downloadExcel}
            disabled={!data || exporting === 'excel'}
          >
            <FileSpreadsheet size={15} /> {exporting === 'excel' ? 'Preparing...' : 'Download Excel (.xlsx)'}
          </button>
          <button
            type="button"
            className="btn-primary sm"
            onClick={downloadPDF}
            disabled={!data || exporting === 'pdf'}
          >
            <FileText size={15} /> {exporting === 'pdf' ? 'Preparing...' : 'Download PDF (.pdf)'}
          </button>
        </div>
      </div>

      {data && (
        <div className="breakdown-grid">
          <div className="admin-card">
            <h4>Collected by Type (Range)</h4>
            <ul className="breakdown-list">
              {Object.keys(data.by_type || {}).length === 0 ? (
                <li className="muted">No data in range yet.</li>
              ) : (
                Object.entries(data.by_type).map(([k, v]) => (
                  <li key={k}>
                    <span>{k.replace('_', ' ')}</span>
                    <strong>{inr(v)}</strong>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="admin-card">
            <h4>Collected by Mode (Range)</h4>
            <ul className="breakdown-list">
              {Object.keys(data.by_mode || {}).length === 0 ? (
                <li className="muted">No paid transactions yet.</li>
              ) : (
                Object.entries(data.by_mode).map(([k, v]) => (
                  <li key={k}>
                    <span>{k.toUpperCase()}</span>
                    <strong>{inr(v)}</strong>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      <div className="admin-card">
        <h4>Transactions ({data?.transactions?.length || 0})</h4>
        <div className="table-scroll">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Client</th>
                <th>Type</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Mode</th>
                <th>Collected</th>
              </tr>
            </thead>
            <tbody>
              {(!data?.transactions || data.transactions.length === 0) ? (
                <tr>
                  <td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 20 }}>
                    No bookings in this date range.
                  </td>
                </tr>
              ) : (
                data.transactions.map(r => (
                  <tr key={r.id}>
                    <td>{r.date}<br /><small className="muted">{r.time}</small></td>
                    <td><strong>{r.customer_name}</strong><br /><small className="muted">{r.reference_code}</small></td>
                    <td>{r.inquiry_type.replace('_', ' ')}</td>
                    <td><span className="badge-mini">{r.status}</span></td>
                    <td><span className={`badge-mini pay-${r.payment_status}`}>{r.payment_status}</span></td>
                    <td>{r.payment_mode.toUpperCase()}</td>
                    <td><strong>{inr(r.collected_inr)}</strong>{r.payment_status !== 'paid' && <><br /><small className="muted">Est: {inr(r.estimated_total_inr)}</small></>}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
