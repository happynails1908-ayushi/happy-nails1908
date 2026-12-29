import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  Image as ImageIcon,
  IndianRupee,
  Lock,
  LogOut,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react'
import { FESTIVAL_THEMES } from '../data.js'
import FinanceTab from './FinanceTab.jsx'

const STATUS_OPTIONS = ['new', 'confirmed', 'in_progress', 'completed', 'cancelled']
const PAY_STATUS_OPTIONS = ['unpaid', 'pending', 'paid', 'failed', 'refunded']
const TIME_SLOTS = ['11:00 AM', '12:30 PM', '2:30 PM', '4:00 PM', '5:30 PM', '7:00 PM']

function compressImageFile(file, maxDim = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file.'))
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        c.getContext('2d').drawImage(img, 0, 0, w, h)
        const dataUrl = c.toDataURL('image/webp', quality)
        resolve({ mimeType: 'image/webp', dataBase64: dataUrl })
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read file.'))
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(file)
  })
}

function getISTDays(todayStr) {
  const base = todayStr ? new Date(`${todayStr}T00:00:00Z`) : new Date(Date.now() + 5.5 * 3600 * 1000)
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(base)
    d.setUTCDate(d.getUTCDate() + i)
    return {
      iso: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
    }
  })
}

export default function AdminDashboard({ onBack, onCatalogChanged }) {
  const [authChecked, setAuthChecked] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [currentAdmin, setCurrentAdmin] = useState(null)

  const [username, setUsername] = useState('ayushi')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')

  const [tab, setTab] = useState('calendar')
  const [inquiries, setInquiries] = useState([])
  const [services, setServices] = useState([])
  const [palettes, setPalettes] = useState([])
  const [blockedDates, setBlockedDates] = useState([])
  const [offers, setOffers] = useState([])
  const [mediaList, setMediaList] = useState([])
  const [mediaUsage, setMediaUsage] = useState({ total: 0, max: 100 * 1024 * 1024 })
  const [teamAdmins, setTeamAdmins] = useState([])
  const [activeTheme, setActiveTheme] = useState('default')
  const [bookingWindow, setBookingWindow] = useState({})

  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState('')
  const [errorBanner, setErrorBanner] = useState('')

  // Forms
  const [blockForm, setBlockForm] = useState({ start_date: '', end_date: '', reason: 'Studio Closed' })
  const [newSvc, setNewSvc] = useState({
    category: 'Gel Polish',
    name: '',
    price_inr: '',
    discount_percent: 0,
    duration_mins: 45,
    description: '',
  })
  const [editingSvcId, setEditingSvcId] = useState(null)
  const [editingSvc, setEditingSvc] = useState(null)
  const [newOffer, setNewOffer] = useState({ title: '', subtitle: '', badge: 'Festive Offer', discount_text: '', valid_until: '', poster_url: '' })
  const [offerUploading, setOfferUploading] = useState(false)
  const [mediaForm, setMediaForm] = useState({ title: '', caption: '', file: null })
  const [mediaUploading, setMediaUploading] = useState(false)
  const [newAdmin, setNewAdmin] = useState({ username: '', display_name: '', password: '' })
  const [showNewAdminPass, setShowNewAdminPass] = useState(false)
  const [showWalkinForm, setShowWalkinForm] = useState(false)
  const [walkinForm, setWalkinForm] = useState({
    customer_name: '',
    phone: '',
    inquiry_type: 'appointment',
    preferred_date: '',
    preferred_time: '',
    service_ids: [],
    estimated_total_inr: '',
    final_amount_paid_inr: '',
    payment_status: 'paid',
    payment_mode: 'cash',
    notes: '',
  })

  const showToast = msg => {
    setErrorBanner('')
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const showError = msg => {
    setErrorBanner(msg)
    setTimeout(() => setErrorBanner(''), 4500)
  }

  const submitWalkinBooking = async e => {
    e.preventDefault()
    const payload = {
      customer_name: walkinForm.customer_name,
      phone: walkinForm.phone,
      inquiry_type: walkinForm.inquiry_type,
      preferred_date: walkinForm.preferred_date || bookingWindow.today_ist || undefined,
      preferred_time: walkinForm.preferred_time,
      service_ids: walkinForm.service_ids,
      estimated_total_inr: walkinForm.estimated_total_inr !== '' ? Number(walkinForm.estimated_total_inr) : undefined,
      final_amount_paid_inr: walkinForm.final_amount_paid_inr !== '' ? Number(walkinForm.final_amount_paid_inr) : null,
      payment_status: walkinForm.payment_status,
      payment_mode: walkinForm.payment_mode,
      status: walkinForm.payment_status === 'paid' ? 'completed' : 'confirmed',
      notes: walkinForm.notes,
    }
    const res = await fetch('/api/admin/manual-booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (!res.ok) return showError(data.error || 'Could not save walk-in booking')
    setWalkinForm({
      customer_name: '',
      phone: '',
      inquiry_type: 'appointment',
      preferred_date: '',
      preferred_time: '',
      service_ids: [],
      estimated_total_inr: '',
      final_amount_paid_inr: '',
      payment_status: 'paid',
      payment_mode: 'cash',
      notes: '',
    })
    setShowWalkinForm(false)
    await loadAll()
    onCatalogChanged?.()
    showToast('Walk-in / direct client saved!')
  }

  const toggleWalkinService = id => {
    setWalkinForm(prev => {
      const nextIds = prev.service_ids.includes(id)
        ? prev.service_ids.filter(x => x !== id)
        : [...prev.service_ids, id]
      const autoSum = services
        .filter(s => nextIds.includes(s.id))
        .reduce((acc, s) => acc + Math.round(Number(s.price_inr || 0) * (1 - Number(s.discount_percent || 0) / 100)), 0)
      return {
        ...prev,
        service_ids: nextIds,
        estimated_total_inr: nextIds.length ? String(autoSum) : '',
      }
    })
  }

  const checkSession = async () => {
    try {
      const res = await fetch('/api/admin/session')
      const data = await res.json()
      setAuthenticated(Boolean(data.authenticated))
      setCurrentAdmin(data.admin || null)
    } catch {
      setAuthenticated(false)
    } finally {
      setAuthChecked(true)
    }
  }

  const loadAll = async () => {
    setLoading(true)
    try {
      const [inqRes, catRes, mediaRes, teamRes] = await Promise.all([
        fetch(`/api/inquiries?status=${statusFilter}`),
        fetch('/api/catalog?all=1'),
        fetch('/api/admin/media'),
        fetch('/api/admin/users'),
      ])
      if (inqRes.status === 401) {
        setAuthenticated(false)
        return
      }
      if (inqRes.ok) {
        const d = await inqRes.json()
        setInquiries(d.inquiries || [])
      }
      if (catRes.ok) {
        const c = await catRes.json()
        setServices(c.services || [])
        setPalettes(c.palettes || [])
        setBlockedDates(c.blocked_dates || [])
        setOffers(c.offers || [])
        setActiveTheme(c.active_theme || 'default')
        setBookingWindow(c.booking_window || {})
      }
      if (mediaRes.ok) {
        const m = await mediaRes.json()
        setMediaList(m.media || [])
        setMediaUsage({ total: m.total_bytes || 0, max: m.max_bytes || 100 * 1024 * 1024 })
      }
      if (teamRes.ok) {
        const t = await teamRes.json()
        setTeamAdmins(t.admins || [])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkSession()
  }, [])

  useEffect(() => {
    if (authenticated) loadAll()
  }, [authenticated, statusFilter])

  const handleLogin = async e => {
    e.preventDefault()
    setLoginError('')
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Login failed')
      setAuthenticated(true)
      setCurrentAdmin(data.admin)
      setPassword('')
    } catch (err) {
      setLoginError(err.message)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' })
    setAuthenticated(false)
    setCurrentAdmin(null)
  }

  const updateInquiry = async (id, patch) => {
    const res = await fetch('/api/inquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    })
    const data = await res.json()
    if (!res.ok) {
      showError(data.error || 'Could not update inquiry')
      return
    }
    setInquiries(prev => prev.map(x => (x.id === id ? data.inquiry : x)))
    onCatalogChanged?.()
    showToast(
      patch.status === 'confirmed'
        ? 'Approved & added to calendar!'
        : patch.status === 'cancelled'
          ? 'Cancelled — slot is open again!'
          : 'Inquiry updated'
    )
  }

  const deleteInquiry = async id => {
    if (!window.confirm('Delete this inquiry permanently?')) return
    const res = await fetch(`/api/inquiries?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      setInquiries(prev => prev.filter(x => x.id !== id))
      onCatalogChanged?.()
      showToast('Inquiry deleted')
    }
  }

  const handleBlockDates = async e => {
    e.preventDefault()
    if (!blockForm.start_date) return
    const res = await fetch('/api/admin/blocked-dates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(blockForm),
    })
    const data = await res.json()
    if (!res.ok) return showError(data.error || 'Could not block dates')
    setBlockForm({ start_date: '', end_date: '', reason: 'Studio Closed' })
    await loadAll()
    onCatalogChanged?.()
    showToast(`Blocked ${data.count} day(s)`)
  }

  const unblockDate = async id => {
    const res = await fetch(`/api/admin/blocked-dates?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      await loadAll()
      onCatalogChanged?.()
      showToast('Date unblocked')
    }
  }

  const switchTheme = async theme => {
    const res = await fetch('/api/admin/theme', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme }),
    })
    if (res.ok) {
      setActiveTheme(theme)
      onCatalogChanged?.()
      showToast(`Theme switched to ${FESTIVAL_THEMES[theme]?.label || theme}`)
    }
  }

  const handleOfferPosterUpload = async e => {
    const file = e.target.files?.[0]
    if (!file) return
    setOfferUploading(true)
    try {
      const { mimeType, dataBase64 } = await compressImageFile(file)
      const res = await fetch('/api/admin/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newOffer.title || file.name,
          mime_type: mimeType,
          data_base64: dataBase64,
          placement: 'offer',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setNewOffer(prev => ({ ...prev, poster_url: data.media.url }))
      await loadAll()
      showToast('Poster uploaded!')
    } catch (err) {
      showError(err.message)
    } finally {
      setOfferUploading(false)
    }
  }

  const addOffer = async e => {
    e.preventDefault()
    const res = await fetch('/api/admin/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newOffer),
    })
    if (res.ok) {
      setNewOffer({ title: '', subtitle: '', badge: 'Festive Offer', discount_text: '', valid_until: '', poster_url: '' })
      await loadAll()
      onCatalogChanged?.()
      showToast('Offer published!')
    }
  }

  const toggleOffer = async offer => {
    const res = await fetch('/api/admin/offers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: offer.id, is_active: !offer.is_active }),
    })
    if (res.ok) {
      await loadAll()
      onCatalogChanged?.()
      showToast(offer.is_active ? 'Offer hidden' : 'Offer active')
    }
  }

  const deleteOffer = async id => {
    const res = await fetch(`/api/admin/offers?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      await loadAll()
      onCatalogChanged?.()
      showToast('Offer deleted')
    }
  }

  const addService = async e => {
    e.preventDefault()
    const res = await fetch('/api/admin/services', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newSvc),
    })
    if (res.ok) {
      setNewSvc(prev => ({
        category: prev.category,
        name: '',
        price_inr: '',
        discount_percent: 0,
        duration_mins: 45,
        description: '',
      }))
      await loadAll()
      onCatalogChanged?.()
      showToast('Service added & live on site!')
    }
  }

  const startEditService = svc => {
    setEditingSvcId(svc.id)
    setEditingSvc({
      category: svc.category,
      name: svc.name,
      description: svc.description || '',
      price_inr: svc.price_inr,
      discount_percent: svc.discount_percent || 0,
      duration_mins: svc.duration_mins || 45,
    })
  }

  const saveEditService = async e => {
    e.preventDefault()
    if (!editingSvcId || !editingSvc) return
    const res = await fetch('/api/admin/services', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingSvcId,
        category: editingSvc.category,
        name: editingSvc.name,
        description: editingSvc.description,
        price_inr: Number(editingSvc.price_inr),
        discount_percent: Number(editingSvc.discount_percent || 0),
        duration_mins: Number(editingSvc.duration_mins || 45),
      }),
    })
    if (res.ok) {
      setEditingSvcId(null)
      setEditingSvc(null)
      await loadAll()
      onCatalogChanged?.()
      showToast('Service updated!')
    }
  }

  const updateServiceField = async (svc, patch) => {
    const res = await fetch('/api/admin/services', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: svc.id, ...patch }),
    })
    if (res.ok) {
      await loadAll()
      onCatalogChanged?.()
      showToast('Service updated')
    }
  }

  const deleteService = async id => {
    if (!window.confirm('Remove this service?')) return
    const res = await fetch(`/api/admin/services?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      await loadAll()
      onCatalogChanged?.()
      showToast('Service removed')
    }
  }

  const handleMediaUpload = async e => {
    e.preventDefault()
    const file = mediaForm.file
    if (!file) return showError('Please choose an image or short video file.')
    setMediaUploading(true)
    try {
      const isVideo = file.type.startsWith('video/')
      let mimeType = file.type
      let dataBase64 = ''
      if (isVideo) {
        if (file.size > 2.8 * 1024 * 1024) {
          throw new Error('Video must be 2.8 MB or smaller to fit serverless upload limits.')
        }
        dataBase64 = await fileToBase64(file)
      } else {
        const compressed = await compressImageFile(file)
        mimeType = compressed.mimeType
        dataBase64 = compressed.dataBase64
      }
      const res = await fetch('/api/admin/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: mediaForm.title || file.name,
          caption: mediaForm.caption,
          mime_type: mimeType,
          data_base64: dataBase64,
          placement: 'instagram',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setMediaForm({ title: '', caption: '', file: null })
      await loadAll()
      onCatalogChanged?.()
      showToast('Uploaded to Instagram Showcase!')
    } catch (err) {
      showError(err.message)
    } finally {
      setMediaUploading(false)
    }
  }

  const deleteMedia = async id => {
    const res = await fetch(`/api/admin/media?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      await loadAll()
      onCatalogChanged?.()
      showToast('Media deleted')
    }
  }

  const addTeamAdmin = async e => {
    e.preventDefault()
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newAdmin),
    })
    const data = await res.json()
    if (!res.ok) return showError(data.error || 'Could not create admin')
    setNewAdmin({ username: '', display_name: '', password: '' })
    await loadAll()
    showToast('Team admin added!')
  }

  const forceLogoutAdmin = async id => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, force_logout: true }),
    })
    if (res.ok) {
      await loadAll()
      showToast('Device session cleared')
    }
  }

  const toggleAdminActive = async a => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id, is_active: !a.is_active }),
    })
    if (res.ok) {
      await loadAll()
      showToast(a.is_active ? 'Admin disabled' : 'Admin enabled')
    }
  }

  const calendarDays = useMemo(() => getISTDays(bookingWindow.today_ist), [bookingWindow.today_ist])
  const blockedMap = useMemo(() => new Map(blockedDates.map(b => [b.blocked_date, b])), [blockedDates])
  const confirmedAppointments = useMemo(
    () => inquiries.filter(i => ['confirmed', 'in_progress'].includes(i.status) && i.preferred_date && i.preferred_time),
    [inquiries]
  )

  if (!authChecked) {
    return (
      <div className="admin-shell center">
        <p>Checking session...</p>
      </div>
    )
  }

  if (!authenticated) {
    return (
      <div className="admin-shell center">
        <form className="admin-login-card" onSubmit={handleLogin}>
          <button type="button" className="back-link" onClick={onBack}>
            <ArrowLeft size={16} /> Back to Studio
          </button>
          <div className="login-icon">
            <Lock size={24} />
          </div>
          <h1>Studio Vault</h1>
          <p>Single-device protected console. Sign out before switching devices.</p>
          <input
            type="text"
            placeholder="Admin username (default: ayushi)"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
          <div className="password-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {loginError && <p className="form-error">{loginError}</p>}
          <button type="submit" className="btn-primary full-w">
            Sign In
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-brand">
          <button type="button" className="icon-btn" onClick={onBack} aria-label="Back to site">
            <ArrowLeft size={18} />
          </button>
          <div>
            <strong>{currentAdmin?.display_name || 'Studio Vault'}</strong>
            <span>Single-device lock active · @{currentAdmin?.username}</span>
          </div>
        </div>
        <div className="admin-actions">
          <button type="button" className="icon-btn" onClick={loadAll} aria-label="Refresh">
            <RefreshCw size={17} className={loading ? 'spin' : ''} />
          </button>
          <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {toast && (
        <div className="admin-toast" role="status">
          <CheckCircle2 size={15} /> {toast}
        </div>
      )}
      {errorBanner && (
        <div className="admin-toast error" role="alert">
          {errorBanner}
        </div>
      )}

      <main className="admin-main">
        {/* 1. APPOINTMENT CALENDAR & BLOCKED DATES */}
        {tab === 'calendar' && (
          <section className="admin-stack">
            <h2>Appointment Chart (Next 4 Days)</h2>
            <p className="muted">Only approved/confirmed inquiries occupy a slot. Cancelling re-opens the slot immediately.</p>
            <div className="cal-swipe-hint">Swipe → to view all 5 days</div>

            <div className="calendar-scroll">
              <div className="calendar-grid">
                <div className="cal-corner">Slot (IST)</div>
                {calendarDays.map(d => {
                  const blk = blockedMap.get(d.iso)
                  return (
                    <div key={d.iso} className={`cal-day-head ${blk ? 'blocked' : ''}`}>
                      <strong>{d.label}</strong>
                      <span>{blk ? `Closed: ${blk.reason}` : d.iso}</span>
                    </div>
                  )
                })}

                {TIME_SLOTS.map(slot => (
                  <>
                    <div key={`lbl-${slot}`} className="cal-slot-label">
                      {slot}
                    </div>
                    {calendarDays.map(d => {
                      const blk = blockedMap.get(d.iso)
                      const booking = confirmedAppointments.find(
                        a => a.preferred_date === d.iso && a.preferred_time === slot
                      )
                      return (
                        <div
                          key={`${d.iso}-${slot}`}
                          className={`cal-cell ${blk ? 'blocked' : booking ? 'booked' : 'empty'}`}
                        >
                          {blk ? (
                            <span className="cal-tag">Unavailable</span>
                          ) : booking ? (
                            <div className="cal-booking">
                              <strong>{booking.customer_name}</strong>
                              <span>{booking.inquiry_type.replace('_', ' ')} · {booking.reference_code}</span>
                              <div className="cal-booking-actions">
                                <a href={`tel:${booking.phone}`} title="Call">
                                  <Phone size={12} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => updateInquiry(booking.id, { status: 'cancelled' })}
                                  title="Cancel & re-open slot"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <span className="cal-empty-lbl">Empty</span>
                          )}
                        </div>
                      )
                    })}
                  </>
                ))}
              </div>
            </div>

            <form className="admin-form-card" onSubmit={handleBlockDates}>
              <h3><Ban size={16} /> Mark Unavailable / Holiday Dates</h3>
              <div className="form-grid">
                <div className="form-field">
                  <label>From Date</label>
                  <input
                    type="date"
                    value={blockForm.start_date}
                    onChange={e => setBlockForm({ ...blockForm, start_date: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>To Date (Optional)</label>
                  <input
                    type="date"
                    value={blockForm.end_date}
                    min={blockForm.start_date}
                    onChange={e => setBlockForm({ ...blockForm, end_date: e.target.value })}
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Reason (e.g., Year-End Break 29–31 Dec)"
                value={blockForm.reason}
                onChange={e => setBlockForm({ ...blockForm, reason: e.target.value })}
              />
              <button type="submit" className="btn-primary sm">
                Block Selected Date(s)
              </button>
            </form>

            {blockedDates.length > 0 && (
              <div className="admin-cards">
                {blockedDates.map(b => (
                  <div key={b.id} className="admin-card compact">
                    <div>
                      <strong>{b.blocked_date}</strong>
                      <p className="muted">{b.reason}</p>
                    </div>
                    <button type="button" className="btn-secondary sm" onClick={() => unblockDate(b.id)}>
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 2. INQUIRIES & APPROVAL GATE */}
        {tab === 'inquiries' && (
          <section className="admin-stack">
            <div className="admin-sec-head-row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <h2>Inquiries &amp; Bookings ({inquiries.length})</h2>
              <button
                type="button"
                className="btn-primary sm"
                onClick={() => setShowWalkinForm(v => !v)}
              >
                <Plus size={15} /> {showWalkinForm ? 'Close Form' : 'Add Walk-in / Direct Client'}
              </button>
            </div>

            {showWalkinForm && (
              <form className="admin-form-card" onSubmit={submitWalkinBooking}>
                <h3>Add Walk-in / Direct / Family Client</h3>
                <div className="form-grid">
                  <div className="form-field">
                    <label>Client Name *</label>
                    <input
                      type="text"
                      placeholder="e.g., Meera (Family)"
                      value={walkinForm.customer_name}
                      onChange={e => setWalkinForm({ ...walkinForm, customer_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Phone (Optional)</label>
                    <input
                      type="tel"
                      placeholder="10-digit mobile or leave blank"
                      value={walkinForm.phone}
                      onChange={e => setWalkinForm({ ...walkinForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label>Date</label>
                    <input
                      type="date"
                      value={walkinForm.preferred_date || bookingWindow.today_ist || ''}
                      onChange={e => setWalkinForm({ ...walkinForm, preferred_date: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label>Time Slot (optional)</label>
                    <select
                      value={walkinForm.preferred_time}
                      onChange={e => setWalkinForm({ ...walkinForm, preferred_time: e.target.value })}
                    >
                      <option value="">Walk-in (No slot lock)</option>
                      {TIME_SLOTS.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Original / Estimate (₹)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Auto from services or custom"
                      value={walkinForm.estimated_total_inr}
                      onChange={e => setWalkinForm({ ...walkinForm, estimated_total_inr: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label>Final Amount Paid (₹) — 0 for Free</label>
                    <div className="upload-row">
                      <input
                        type="number"
                        min="0"
                        placeholder={walkinForm.estimated_total_inr || 'e.g., 2000 or 0'}
                        value={walkinForm.final_amount_paid_inr}
                        onChange={e => setWalkinForm({ ...walkinForm, final_amount_paid_inr: e.target.value })}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="btn-secondary sm"
                        onClick={() => setWalkinForm({ ...walkinForm, final_amount_paid_inr: '0', payment_status: 'paid' })}
                      >
                        Free (₹0)
                      </button>
                    </div>
                  </div>
                  <div className="form-field">
                    <label>Payment Status</label>
                    <select
                      value={walkinForm.payment_status}
                      onChange={e => setWalkinForm({ ...walkinForm, payment_status: e.target.value })}
                    >
                      <option value="paid">Paid</option>
                      <option value="unpaid">Unpaid</option>
                      <option value="pending">Pending</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Payment Mode</label>
                    <select
                      value={walkinForm.payment_mode}
                      onChange={e => setWalkinForm({ ...walkinForm, payment_mode: e.target.value })}
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Card</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="form-field">
                  <label>Quick Services</label>
                  <div className="chip-grid">
                    {services.filter(s => s.is_active).map(s => {
                      const active = walkinForm.service_ids.includes(s.id)
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`chip ${active ? 'active' : ''}`}
                          onClick={() => toggleWalkinService(s.id)}
                        >
                          <span>{s.category}: {s.name}</span>
                          <b>₹{Math.round(Number(s.price_inr) * (1 - Number(s.discount_percent || 0) / 100))}</b>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="form-field">
                  <label>Note (e.g., Home / Family discount)</label>
                  <input
                    type="text"
                    placeholder="e.g., Family discount ₹2500 -> ₹2000"
                    value={walkinForm.notes}
                    onChange={e => setWalkinForm({ ...walkinForm, notes: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn-primary sm">
                  <CheckCircle2 size={15} /> Save Direct Client
                </button>
              </form>
            )}

            <div className="filter-pills compact">
              {['all', ...STATUS_OPTIONS].map(st => (
                <button
                  key={st}
                  type="button"
                  className={`pill-btn ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            {inquiries.length === 0 ? (
              <div className="admin-empty">No inquiries here.</div>
            ) : (
              <div className="admin-cards">
                {inquiries.map(inq => (
                  <article key={inq.id} className="admin-card">
                    <div className="admin-card-top">
                      <div>
                        <span className="ref-badge">{inq.reference_code}</span>
                        <h3>{inq.customer_name}</h3>
                        <p className="muted">
                          {inq.inquiry_type.replace('_', ' ')} · {inq.nail_shape} ({inq.nail_size})
                        </p>
                      </div>
                      <strong className="admin-price">₹{inq.estimated_total_inr}/-</strong>
                    </div>

                    <div className="admin-card-meta">
                      {inq.preferred_date && (
                        <span>
                          Requested Slot: <strong>{inq.preferred_date}</strong> at <strong>{inq.preferred_time}</strong>
                        </span>
                      )}
                      {inq.palette_id && <span>3D Palette: {inq.palette_id}</span>}
                      {inq.notes && <p className="admin-notes">&ldquo;{inq.notes}&rdquo;</p>}
                    </div>

                    {inq.status === 'new' && (
                      <div className="approval-bar">
                        <button
                          type="button"
                          className="btn-primary sm"
                          onClick={() => updateInquiry(inq.id, { status: 'confirmed' })}
                        >
                          <CheckCircle2 size={14} /> Approve &amp; Book Slot
                        </button>
                        <button
                          type="button"
                          className="btn-secondary sm"
                          onClick={() => updateInquiry(inq.id, { status: 'cancelled' })}
                        >
                          Decline
                        </button>
                      </div>
                    )}

                    <div className="admin-controls-row">
                      <label>
                        Status
                        <select
                          value={inq.status}
                          onChange={e => updateInquiry(inq.id, { status: e.target.value })}
                        >
                          {STATUS_OPTIONS.map(s => (
                            <option key={s} value={s}>
                              {s.replace('_', ' ')}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Payment ({inq.currency || 'INR'})
                        <select
                          value={inq.payment_status}
                          onChange={e => updateInquiry(inq.id, { payment_status: e.target.value })}
                        >
                          {PAY_STATUS_OPTIONS.map(p => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Amount Paid (₹)
                        <input
                          type="number"
                          min="0"
                          placeholder={String(inq.estimated_total_inr || 0)}
                          defaultValue={inq.final_amount_paid_inr ?? ''}
                          onBlur={e => {
                            const val = e.target.value === '' ? '' : Number(e.target.value)
                            if (val !== '' && val !== inq.final_amount_paid_inr) {
                              updateInquiry(inq.id, { final_amount_paid_inr: val })
                            }
                          }}
                        />
                      </label>

                      <label>
                        Payment Mode
                        <select
                          value={inq.payment_mode || 'upi'}
                          onChange={e => updateInquiry(inq.id, { payment_mode: e.target.value })}
                        >
                          <option value="upi">UPI</option>
                          <option value="cash">Cash</option>
                          <option value="card">Card</option>
                          <option value="other">Other</option>
                        </select>
                      </label>
                    </div>

                    <div className="admin-card-actions">
                      <a href={`tel:${inq.phone}`} className="btn-secondary sm">
                        <Phone size={14} /> Call
                      </a>
                      <a
                        href={`https://wa.me/91${inq.phone.replace(/^\+91/, '')}?text=${encodeURIComponent(
                          `Hi ${inq.customer_name}, regarding your Happy Nails booking ${inq.reference_code}:`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary sm"
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </a>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => deleteInquiry(inq.id)}
                        aria-label="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 3. SERVICES & DISCOUNTS */}
        {tab === 'services' && (() => {
          const CATEGORIES = ['Gel Polish', 'Extension', 'Acrylic', 'Add ons', 'Removal']
          const filteredServices = services.filter(s => s.category === newSvc.category)
          return (
            <section className="admin-stack">
              <h2>Services, Pricing &amp; Discounts</h2>
              <form className="admin-form-card" onSubmit={addService}>
                <h3>Add New Service</h3>
                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="svc-cat">Category (filters list below)</label>
                    <select
                      id="svc-cat"
                      value={newSvc.category}
                      onChange={e => setNewSvc({ ...newSvc, category: e.target.value })}
                    >
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="svc-name">Service Name *</label>
                    <input
                      id="svc-name"
                      type="text"
                      placeholder="e.g., Toe Gel / Bridal Set"
                      value={newSvc.name}
                      onChange={e => setNewSvc({ ...newSvc, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="svc-price">Base Price (₹ INR) *</label>
                    <input
                      id="svc-price"
                      type="number"
                      min="0"
                      placeholder="e.g., 599"
                      value={newSvc.price_inr}
                      onChange={e => setNewSvc({ ...newSvc, price_inr: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="svc-disc">Discount % (0–90)</label>
                    <input
                      id="svc-disc"
                      type="number"
                      min="0"
                      max="90"
                      placeholder="0 = no discount"
                      value={newSvc.discount_percent}
                      onChange={e => setNewSvc({ ...newSvc, discount_percent: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="svc-dur">Duration (Minutes)</label>
                    <input
                      id="svc-dur"
                      type="number"
                      min="5"
                      placeholder="e.g., 45"
                      value={newSvc.duration_mins}
                      onChange={e => setNewSvc({ ...newSvc, duration_mins: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="svc-desc">Description (shown on website)</label>
                  <textarea
                    id="svc-desc"
                    rows={2}
                    placeholder="e.g., Chip-resistant gel polish for toes with clean shaping and glossy finish."
                    value={newSvc.description}
                    onChange={e => setNewSvc({ ...newSvc, description: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn-primary sm">
                  <Plus size={15} /> Add to {newSvc.category}
                </button>
              </form>

              <div className="filter-pills compact">
                {CATEGORIES.map(c => (
                  <button
                    key={c}
                    type="button"
                    className={`pill-btn ${newSvc.category === c ? 'active' : ''}`}
                    onClick={() => setNewSvc({ ...newSvc, category: c })}
                  >
                    {c} ({services.filter(s => s.category === c).length})
                  </button>
                ))}
              </div>

              {filteredServices.length === 0 ? (
                <div className="admin-empty">No services in {newSvc.category} yet. Add one above.</div>
              ) : (
                <div className="admin-cards">
                  {filteredServices.map(svc => {
                    const isEditing = editingSvcId === svc.id
                    return (
                      <div key={svc.id} className="admin-card">
                        {isEditing ? (
                          <form className="admin-stack" onSubmit={saveEditService}>
                            <div className="form-grid">
                              <div className="form-field">
                                <label>Category</label>
                                <select
                                  value={editingSvc.category}
                                  onChange={e => setEditingSvc({ ...editingSvc, category: e.target.value })}
                                >
                                  {CATEGORIES.map(c => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="form-field">
                                <label>Service Name</label>
                                <input
                                  type="text"
                                  value={editingSvc.name}
                                  onChange={e => setEditingSvc({ ...editingSvc, name: e.target.value })}
                                  required
                                />
                              </div>
                              <div className="form-field">
                                <label>Base Price (₹)</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={editingSvc.price_inr}
                                  onChange={e => setEditingSvc({ ...editingSvc, price_inr: e.target.value })}
                                  required
                                />
                              </div>
                              <div className="form-field">
                                <label>Discount (%)</label>
                                <input
                                  type="number"
                                  min="0"
                                  max="90"
                                  value={editingSvc.discount_percent}
                                  onChange={e => setEditingSvc({ ...editingSvc, discount_percent: e.target.value })}
                                />
                              </div>
                              <div className="form-field">
                                <label>Duration (mins)</label>
                                <input
                                  type="number"
                                  min="5"
                                  value={editingSvc.duration_mins}
                                  onChange={e => setEditingSvc({ ...editingSvc, duration_mins: e.target.value })}
                                />
                              </div>
                            </div>
                            <div className="form-field">
                              <label>Description</label>
                              <textarea
                                rows={2}
                                value={editingSvc.description}
                                onChange={e => setEditingSvc({ ...editingSvc, description: e.target.value })}
                                placeholder="Short description shown under the service name..."
                              />
                            </div>
                            <div className="admin-card-actions">
                              <button type="submit" className="btn-primary sm">Save Changes</button>
                              <button
                                type="button"
                                className="btn-secondary sm"
                                onClick={() => {
                                  setEditingSvcId(null)
                                  setEditingSvc(null)
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="admin-card-top">
                              <div>
                                <div className="service-title-line">
                                  <strong>{svc.name}</strong>
                                  {Number(svc.discount_percent || 0) > 0 && (
                                    <span className="discount-badge">{svc.discount_percent}% OFF</span>
                                  )}
                                  <span className="duration-pill">{svc.duration_mins || 45}m</span>
                                </div>
                                <p className="muted" style={{ marginTop: 4 }}>
                                  {svc.description || 'No description yet — tap Edit to add one.'}
                                </p>
                              </div>
                              <strong className="admin-price">₹{svc.price_inr}/-</strong>
                            </div>
                            <div className="admin-card-actions" style={{ flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn-secondary sm"
                                onClick={() => startEditService(svc)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className={`pill-btn ${svc.is_active ? 'active' : ''}`}
                                onClick={() => updateServiceField(svc, { is_active: !svc.is_active })}
                              >
                                {svc.is_active ? 'Active' : 'Hidden'}
                              </button>
                              <button
                                type="button"
                                className="icon-btn danger"
                                onClick={() => deleteService(svc.id)}
                                aria-label="Delete service"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })()}

        {/* 4. OFFERS & FESTIVAL THEME SWITCHER */}
        {tab === 'offers' && (
          <section className="admin-stack">
            <h2><Sparkles size={18} /> Festival Theme Switcher</h2>
            <div className="theme-grid">
              {Object.entries(FESTIVAL_THEMES).map(([key, info]) => (
                <button
                  key={key}
                  type="button"
                  className={`theme-pill ${activeTheme === key ? 'active' : ''}`}
                  onClick={() => switchTheme(key)}
                >
                  <strong>{info.label}</strong>
                  <span>{activeTheme === key ? 'Active on Site' : 'Tap to Activate'}</span>
                </button>
              ))}
            </div>

            <h2><Tag size={18} /> Promotional Offers &amp; Posters</h2>
            <form className="admin-form-card" onSubmit={addOffer}>
              <h3>Create Client Offer</h3>
              <div className="form-grid">
                <input
                  type="text"
                  placeholder="Offer Title (e.g., Diwali Bridal Combo)"
                  value={newOffer.title}
                  onChange={e => setNewOffer({ ...newOffer, title: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Highlight (e.g., Flat 20% OFF Extensions)"
                  value={newOffer.discount_text}
                  onChange={e => setNewOffer({ ...newOffer, discount_text: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Badge (e.g., Festive Special)"
                  value={newOffer.badge}
                  onChange={e => setNewOffer({ ...newOffer, badge: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Valid until (e.g., 31 Dec)"
                  value={newOffer.valid_until}
                  onChange={e => setNewOffer({ ...newOffer, valid_until: e.target.value })}
                />
              </div>
              <input
                type="text"
                placeholder="Short offer details..."
                value={newOffer.subtitle}
                onChange={e => setNewOffer({ ...newOffer, subtitle: e.target.value })}
              />
              <div className="upload-row">
                <label className="btn-secondary sm">
                  {offerUploading ? 'Uploading Poster...' : 'Upload Poster Image'}
                  <input type="file" accept="image/*" hidden onChange={handleOfferPosterUpload} />
                </label>
                {newOffer.poster_url && <span className="muted">Poster ready!</span>}
              </div>
              <button type="submit" className="btn-primary sm">
                <Plus size={15} /> Publish Offer
              </button>
            </form>

            <div className="admin-cards">
              {offers.map(o => (
                <div key={o.id} className="admin-card compact">
                  <div>
                    <strong>{o.title}</strong>
                    <p className="muted">{o.discount_text || o.subtitle}</p>
                  </div>
                  <div className="admin-inline-edit">
                    <button
                      type="button"
                      className={`pill-btn ${o.is_active ? 'active' : ''}`}
                      onClick={() => toggleOffer(o)}
                    >
                      {o.is_active ? 'Active' : 'Hidden'}
                    </button>
                    <button type="button" className="icon-btn danger" onClick={() => deleteOffer(o.id)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. INSTAGRAM & NEON MEDIA UPLOADS */}
        {tab === 'media' && (
          <section className="admin-stack">
            <h2>Instagram &amp; Studio Media</h2>
            <div className="quota-card">
              <span>
                Neon DB Media Usage: <strong>{(mediaUsage.total / 1048576).toFixed(2)} MB</strong> /{' '}
                {(mediaUsage.max / 1048576).toFixed(0)} MB
              </span>
              <div className="quota-bar">
                <div style={{ width: `${Math.min(100, (mediaUsage.total / mediaUsage.max) * 100)}%` }} />
              </div>
              <small className="muted">Images auto-compress (≤1.5 MB). Short videos MP4/WebM up to 2.8 MB.</small>
            </div>

            <form className="admin-form-card" onSubmit={handleMediaUpload}>
              <h3>Upload Photo or Short Reel</h3>
              <div className="form-grid">
                <input
                  type="text"
                  placeholder="Title (e.g., Bridal Cat-Eye Reel)"
                  value={mediaForm.title}
                  onChange={e => setMediaForm({ ...mediaForm, title: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Caption (optional)"
                  value={mediaForm.caption}
                  onChange={e => setMediaForm({ ...mediaForm, caption: e.target.value })}
                />
              </div>
              <input
                type="file"
                accept="image/*,video/mp4,video/webm"
                onChange={e => setMediaForm({ ...mediaForm, file: e.target.files?.[0] || null })}
                required
              />
              <button type="submit" className="btn-primary sm" disabled={mediaUploading}>
                <Plus size={15} /> {mediaUploading ? 'Uploading...' : 'Upload to Instagram Section'}
              </button>
            </form>

            <div className="admin-cards">
              {mediaList.map(m => (
                <div key={m.id} className="admin-card compact">
                  <div className="admin-thumb-row">
                    {m.media_type === 'video' ? (
                      <video src={m.url} className="admin-thumb" />
                    ) : (
                      <img src={m.url} alt={m.title} className="admin-thumb" />
                    )}
                    <div>
                      <strong>{m.title}</strong>
                      <p className="muted">
                        {m.media_type} · {(m.byte_size / 1024).toFixed(0)} KB · {m.placement}
                      </p>
                    </div>
                  </div>
                  <button type="button" className="icon-btn danger" onClick={() => deleteMedia(m.id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 6. TEAM ADMINS & 3D PALETTES */}
        {tab === 'team' && (
          <section className="admin-stack">
            <h2><Users size={18} /> Team Admins (Single-Device Lock)</h2>
            {currentAdmin?.role === 'super_admin' && (
              <form className="admin-form-card" onSubmit={addTeamAdmin}>
                <h3>Add Team Admin</h3>
                <div className="form-grid">
                  <input
                    type="text"
                    placeholder="Username (e.g., riya)"
                    value={newAdmin.username}
                    onChange={e => setNewAdmin({ ...newAdmin, username: e.target.value })}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Display Name (e.g., Riya Studio)"
                    value={newAdmin.display_name}
                    onChange={e => setNewAdmin({ ...newAdmin, display_name: e.target.value })}
                    required
                  />
                </div>
                <div className="password-wrap">
                  <input
                    type={showNewAdminPass ? 'text' : 'password'}
                    placeholder="Password (min 6 chars)"
                    value={newAdmin.password}
                    onChange={e => setNewAdmin({ ...newAdmin, password: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    className="eye-btn"
                    onClick={() => setShowNewAdminPass(v => !v)}
                    aria-label="Toggle password"
                  >
                    {showNewAdminPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <button type="submit" className="btn-primary sm">
                  <Plus size={15} /> Add Admin
                </button>
              </form>
            )}

            <div className="admin-cards">
              {teamAdmins.map(a => (
                <div key={a.id} className="admin-card compact">
                  <div>
                    <strong>{a.display_name}</strong> <span className="muted">(@{a.username} · {a.role})</span>
                    <p className="muted">{a.is_logged_in ? '🟢 Logged in on 1 device' : '⚪ Signed out'}</p>
                  </div>
                  {currentAdmin?.role === 'super_admin' && (
                    <div className="admin-inline-edit">
                      {a.is_logged_in && (
                        <button type="button" className="btn-secondary sm" onClick={() => forceLogoutAdmin(a.id)}>
                          Clear Session
                        </button>
                      )}
                      {a.id !== currentAdmin.id && (
                        <button
                          type="button"
                          className={`pill-btn ${a.is_active ? 'active' : ''}`}
                          onClick={() => toggleAdminActive(a)}
                        >
                          {a.is_active ? 'Active' : 'Disabled'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <h2><Palette size={18} /> 3D Nail Palettes ({palettes.length})</h2>
            <div className="admin-cards">
              {palettes.map(pal => (
                <div key={pal.id} className="admin-card compact">
                  <div>
                    <strong>{pal.name}</strong>
                    <p className="muted">{pal.subtitle} · ₹{pal.price_inr}/-</p>
                  </div>
                  <button
                    type="button"
                    className={`pill-btn ${pal.is_active ? 'active' : ''}`}
                    onClick={async () => {
                      await fetch('/api/admin/palettes', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: pal.id, is_active: !pal.is_active }),
                      })
                      await loadAll()
                      onCatalogChanged?.()
                      showToast('Palette updated')
                    }}
                  >
                    {pal.is_active ? 'Active' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
        {/* 7. FINANCE & REVENUE REPORTS */}
        {tab === 'finance' && (
          <FinanceTab
            onNotify={showToast}
            onError={showError}
            refreshKey={inquiries.length}
          />
        )}
      </main>

      {(() => {
        const navTabs = [
          { id: 'calendar', label: 'Chart', icon: CalendarDays },
          { id: 'inquiries', label: 'Inquiries', icon: ClipboardList },
          { id: 'finance', label: 'Finance', icon: IndianRupee },
          { id: 'services', label: 'Services', icon: Scissors },
          { id: 'offers', label: 'Themes', icon: Tag },
          { id: 'media', label: 'IG Media', icon: ImageIcon },
          { id: 'team', label: 'Team', icon: Users },
        ]
        const activeIdx = Math.max(0, navTabs.findIndex(t => t.id === tab))
        return (
          <nav className="admin-bottom-nav seven" aria-label="Admin sections">
            <span
              className="nav-glass-slider"
              aria-hidden="true"
              style={{ transform: `translateX(${activeIdx * 100}%)` }}
            />
            {navTabs.map(t => {
              const Icon = t.icon
              return (
                <button key={t.id} type="button" className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
                  <Icon size={17} />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </nav>
        )
      })()}
    </div>
  )
}
