import { useEffect, useMemo, useState } from 'react'
import { Calendar, CheckCircle2, CreditCard, MessageCircle, Send, Sparkles, Ban } from 'lucide-react'
import { STUDIO_INFO } from '../data.js'
import { getDiscountedPrice } from './ServicesSection.jsx'

const SHAPES = ['Almond', 'Coffin', 'Oval', 'Square', 'Stiletto']
const SIZES = ['XS', 'S', 'M', 'L', 'Custom 10-Nail']
const DEFAULT_SLOTS = ['11:00 AM', '12:30 PM', '2:30 PM', '4:00 PM', '5:30 PM', '7:00 PM']

function slotToMinutes(slot) {
  const m = String(slot).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!m) return -1
  let h = Number(m[1])
  const min = Number(m[2])
  const ap = m[3].toUpperCase()
  if (ap === 'PM' && h !== 12) h += 12
  if (ap === 'AM' && h === 12) h = 0
  return h * 60 + min
}

function getISTDays(todayStr) {
  const base = todayStr ? new Date(`${todayStr}T00:00:00Z`) : new Date(Date.now() + 5.5 * 3600 * 1000)
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(base)
    d.setUTCDate(d.getUTCDate() + i)
    const iso = d.toISOString().slice(0, 10)
    const label =
      i === 0
        ? 'Today'
        : i === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    const sub = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    return { iso, label, sub }
  })
}

export default function InquirySection({
  services,
  palettes,
  selectedServiceIds,
  onToggleService,
  selectedPaletteId,
  onSelectPalette,
  blockedDates = [],
  bookedSlots = [],
  bookingWindow = {},
  preselectedNote = '',
  onInquirySubmitted,
  onNavigate,
}) {
  const days = useMemo(() => getISTDays(bookingWindow.today_ist), [bookingWindow.today_ist])
  const timeSlots = bookingWindow.time_slots || DEFAULT_SLOTS
  const blockedMap = useMemo(() => new Map(blockedDates.map(b => [b.blocked_date, b.reason])), [blockedDates])

  const [inquiryType, setInquiryType] = useState('appointment')
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [nailShape, setNailShape] = useState('Almond')
  const [nailSize, setNailSize] = useState('M')
  const [preferredDate, setPreferredDate] = useState(() => days.find(d => !blockedMap.has(d.iso))?.iso || days[0]?.iso || '')
  const [preferredTime, setPreferredTime] = useState('')
  const [notes, setNotes] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('') // Honeypot
  const [consent, setConsent] = useState(true)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(null)

  useEffect(() => {
    if (preselectedNote) setNotes(preselectedNote)
  }, [preselectedNote])

  useEffect(() => {
    if (!preferredDate || blockedMap.has(preferredDate)) {
      const firstOpen = days.find(d => !blockedMap.has(d.iso))
      if (firstOpen) setPreferredDate(firstOpen.iso)
    }
  }, [days, blockedMap, preferredDate])

  const slotStatuses = useMemo(() => {
    const isToday = preferredDate === bookingWindow.today_ist
    const nowMin = Number(bookingWindow.ist_minutes_now || 0)
    return timeSlots.map(slot => {
      const isBooked = bookedSlots.some(b => b.date === preferredDate && b.time === slot)
      const isPast = isToday && slotToMinutes(slot) <= nowMin + 15
      const isBlocked = blockedMap.has(preferredDate)
      return { slot, isBooked, isPast, isBlocked, available: !isBooked && !isPast && !isBlocked }
    })
  }, [timeSlots, bookedSlots, preferredDate, bookingWindow, blockedMap])

  useEffect(() => {
    const currentValid = slotStatuses.find(s => s.slot === preferredTime && s.available)
    if (!currentValid) {
      const firstAvail = slotStatuses.find(s => s.available)
      setPreferredTime(firstAvail ? firstAvail.slot : '')
    }
  }, [slotStatuses, preferredTime])

  const estimatedTotal = useMemo(() => {
    let total = 0
    for (const s of services) {
      if (selectedServiceIds.includes(s.id)) total += getDiscountedPrice(s)
    }
    if (inquiryType !== 'appointment' && selectedPaletteId) {
      const p = palettes.find(x => x.id === selectedPaletteId)
      if (p) total += Number(p.price_inr || 0)
    }
    return total
  }, [services, selectedServiceIds, inquiryType, selectedPaletteId, palettes])

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    if (!consent) {
      setError('Please accept the Privacy Policy and Terms & Conditions to proceed.')
      return
    }
    if (!preferredDate || !preferredTime) {
      setError('Please choose an available date and open time slot.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          phone,
          email,
          inquiry_type: inquiryType,
          service_ids: selectedServiceIds,
          palette_id: inquiryType === 'appointment' ? null : selectedPaletteId,
          nail_shape: nailShape,
          nail_size: nailSize,
          preferred_date: preferredDate,
          preferred_time: preferredTime,
          notes,
          website_url: websiteUrl,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not submit inquiry.')
      setSubmitted(data.inquiry)
      onInquirySubmitted?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const buildWhatsAppLink = inq => {
    const selectedNames = services
      .filter(s => (inq.service_ids || []).includes(s.id))
      .map(s => `${s.category}: ${s.name} (₹${getDiscountedPrice(s)})`)
      .join(', ')
    const pal = palettes.find(p => p.id === inq.palette_id)
    const lines = [
      `Hi Ayushi! New ${inq.inquiry_type.replace('_', ' ')} inquiry (${inq.reference_code}):`,
      `Name: ${inq.customer_name}`,
      `Phone: ${inq.phone}`,
      selectedNames ? `Services: ${selectedNames}` : '',
      pal ? `3D Palette: ${pal.name} (₹${pal.price_inr})` : '',
      `Shape/Size: ${inq.nail_shape} / ${inq.nail_size}`,
      inq.preferred_date ? `Preferred Slot: ${inq.preferred_date} at ${inq.preferred_time}` : '',
      `Estimated Total: ₹${inq.estimated_total_inr}/-`,
      inq.notes ? `Notes: ${inq.notes}` : '',
    ].filter(Boolean)
    return `https://wa.me/${STUDIO_INFO.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`
  }

  return (
    <section id="book" className="section inquiry-section">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">
            <Calendar size={14} /> Book or Order
          </span>
          <h2>Reserve your set or studio slot.</h2>
          <p className="section-sub">
            Studio appointments can be requested up to <strong>4 days in advance</strong>. Slots are confirmed once
            approved by Ayushi.
          </p>
        </div>

        {submitted ? (
          <div className="confirmation-card">
            <CheckCircle2 size={44} className="confirm-icon" />
            <span className="ref-badge">Ref: {submitted.reference_code}</span>
            <h3>Thank you, {submitted.customer_name}!</h3>
            <p>
              Your inquiry is queued for review. Ayushi will confirm your slot or custom set on{' '}
              <strong>{submitted.phone}</strong>.
            </p>
            <div className="confirm-summary">
              <div>
                <span>Estimated Total</span>
                <strong>₹{submitted.estimated_total_inr}/-</strong>
              </div>
              <div>
                <span>Status</span>
                <strong>Pending Studio Approval</strong>
              </div>
            </div>
            <div className="confirm-actions">
              <a
                href={buildWhatsAppLink(submitted)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
              >
                <MessageCircle size={17} /> Send Details on WhatsApp
              </a>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setSubmitted(null)
                  setNotes('')
                }}
              >
                Submit Another Inquiry
              </button>
            </div>
          </div>
        ) : (
          <form className="inquiry-card" onSubmit={handleSubmit}>
            {/* Honeypot against automated bots */}
            <input
              type="text"
              name="website_url"
              value={websiteUrl}
              onChange={e => setWebsiteUrl(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hp-field"
              aria-hidden="true"
            />

            <div className="type-tabs" role="tablist">
              {[
                { id: 'appointment', label: 'Studio Appointment' },
                { id: 'press_on', label: '3D Press-On Set' },
                { id: 'custom', label: 'Bridal / Custom Art' },
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={inquiryType === t.id}
                  className={inquiryType === t.id ? 'active' : ''}
                  onClick={() => setInquiryType(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="slot-picker-box">
              <div className="slot-block">
                <label>
                  1. Choose {inquiryType === 'press_on' ? 'Pickup / Fitting' : inquiryType === 'custom' ? 'Consultation / Bridal' : 'Appointment'} Date (Max 4 days in advance)
                </label>
                <div className="date-chips">
                  {days.map(d => {
                    const reason = blockedMap.get(d.iso)
                    const isBlocked = Boolean(reason)
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        disabled={isBlocked}
                        className={`date-chip ${preferredDate === d.iso ? 'active' : ''} ${isBlocked ? 'blocked' : ''}`}
                        onClick={() => setPreferredDate(d.iso)}
                        title={isBlocked ? `Unavailable: ${reason}` : d.iso}
                      >
                        <strong>{d.label}</strong>
                        <span>{isBlocked ? <><Ban size={11} /> Closed</> : d.sub}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="slot-block">
                <label>2. Choose Open Time Slot</label>
                <div className="time-chips">
                  {slotStatuses.map(st => (
                    <button
                      key={st.slot}
                      type="button"
                      disabled={!st.available}
                      className={`time-chip ${preferredTime === st.slot ? 'active' : ''} ${!st.available ? 'unavailable' : ''}`}
                      onClick={() => setPreferredTime(st.slot)}
                    >
                      <span>{st.slot}</span>
                      {st.isBooked && <em>Booked</em>}
                      {!st.isBooked && st.isPast && <em>Passed</em>}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="hn-name">Full Name *</label>
                <input
                  id="hn-name"
                  type="text"
                  required
                  placeholder="e.g., Priya Patel"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="hn-phone">WhatsApp / Mobile Number *</label>
                <input
                  id="hn-phone"
                  type="tel"
                  required
                  placeholder="10-digit mobile (e.g., 9876543210)"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="hn-email">Email (Optional)</label>
                <input
                  id="hn-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>

              {inquiryType !== 'appointment' && (
                <div className="form-field">
                  <label htmlFor="hn-palette">3D Press-On Palette</label>
                  <select
                    id="hn-palette"
                    value={selectedPaletteId || ''}
                    onChange={e => onSelectPalette(e.target.value)}
                  >
                    <option value="">Choose a palette...</option>
                    {palettes.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ₹{p.price_inr}/-
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-field">
                <label htmlFor="hn-shape">Nail Shape</label>
                <select id="hn-shape" value={nailShape} onChange={e => setNailShape(e.target.value)}>
                  {SHAPES.map(sh => (
                    <option key={sh} value={sh}>
                      {sh}
                    </option>
                  ))}
                </select>
              </div>

              {inquiryType !== 'appointment' && (
                <div className="form-field">
                  <label htmlFor="hn-size">Press-On Size</label>
                  <select id="hn-size" value={nailSize} onChange={e => setNailSize(e.target.value)}>
                    {SIZES.map(sz => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="form-services-picker">
              <label>
                <Sparkles size={14} /> Select Services / Add-ons
              </label>
              <div className="chip-grid">
                {services.map(s => {
                  const active = selectedServiceIds.includes(s.id)
                  const finalPrice = getDiscountedPrice(s)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`chip ${active ? 'active' : ''}`}
                      onClick={() => onToggleService(s.id)}
                    >
                      <span>{s.category === 'Add ons' ? s.name : `${s.category} · ${s.name}`}</span>
                      <b>₹{finalPrice}</b>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="form-field full">
              <label htmlFor="hn-notes">Reference / Custom Notes</label>
              <textarea
                id="hn-notes"
                rows={3}
                placeholder="Share custom sizing (Thumb to Pinky), colour tweaks, bridal outfit theme, or questions..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </div>

            <label className="consent-check">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
              <span>
                I consent to Happy Nails by Ayushi processing my contact details to respond to this inquiry in
                accordance with the{' '}
                <button type="button" className="inline-link" onClick={() => onNavigate('/privacy-policy')}>
                  Privacy Policy
                </button>{' '}
                and{' '}
                <button type="button" className="inline-link" onClick={() => onNavigate('/terms')}>
                  Terms &amp; Conditions
                </button>{' '}
                (DPDP Act, 2023).
              </span>
            </label>

            {error && <p className="form-error">{error}</p>}

            <div className="form-footer">
              <div className="estimate-box">
                <span>Estimated Total</span>
                <strong>₹{estimatedTotal.toLocaleString('en-IN')}/-</strong>
                <small>
                  <CreditCard size={12} /> Pay at studio / UPI · Online checkout ready
                </small>
              </div>
              <button type="submit" className="btn-primary submit-btn" disabled={submitting}>
                <Send size={16} /> {submitting ? 'Submitting...' : 'Submit Inquiry'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
