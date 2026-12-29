import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { MapPin, Phone, Clock, MessageCircle, Sparkles, Menu, X, Camera, Eye } from 'lucide-react'
import Scene from './Scene.jsx'
import {
  DEFAULT_GALLERY,
  DEFAULT_PALETTES,
  DEFAULT_SERVICES,
  FESTIVAL_THEMES,
  STUDIO_INFO,
} from './data.js'
import ServicesSection from './components/ServicesSection.jsx'
import GallerySection from './components/GallerySection.jsx'
import OffersSection from './components/OffersSection.jsx'
import InstagramSection from './components/InstagramSection.jsx'
import InquirySection from './components/InquirySection.jsx'
import LegalPages from './components/LegalPages.jsx'
import AdminDashboard from './components/AdminDashboard.jsx'
import { FestivalDecor, DiwaliFooterDiyas } from './components/FestivalDecor.jsx'

const ADMIN_PATH = import.meta.env.VITE_ADMIN_PATH || '/ayushi-studio-vault'

function IndianFlag() {
  return (
    <svg
      className="india-flag"
      viewBox="0 0 24 16"
      width="20"
      height="14"
      role="img"
      aria-label="India"
    >
      <rect width="24" height="5.34" y="0" fill="#FF9933" />
      <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
      <rect width="24" height="5.34" y="10.66" fill="#138808" />
      <circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" strokeWidth="0.65" />
      <circle cx="12" cy="8" r="0.4" fill="#000080" />
    </svg>
  )
}

export default function App() {
  const [route, setRoute] = useState(() => window.location.pathname || '/')
  const [palettes, setPalettes] = useState(DEFAULT_PALETTES)
  const [services, setServices] = useState(DEFAULT_SERVICES)
  const [gallery, setGallery] = useState(DEFAULT_GALLERY)
  const [activeTheme, setActiveTheme] = useState('default')
  const [visitorCount, setVisitorCount] = useState(null)
  const [offers, setOffers] = useState([])
  const [blockedDates, setBlockedDates] = useState([])
  const [bookedSlots, setBookedSlots] = useState([])
  const [bookingWindow, setBookingWindow] = useState({})
  const [instagramMedia, setInstagramMedia] = useState([])

  const [si, setSi] = useState(0)
  const [phase, setPhase] = useState(0)
  const [selectedServiceIds, setSelectedServiceIds] = useState([])
  const [selectedPaletteId, setSelectedPaletteId] = useState(DEFAULT_PALETTES[0]?.id || 'silver')
  const [preselectedNote, setPreselectedNote] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const prog = useRef(0)
  const stage = useRef()
  const set = palettes[si] || palettes[0]

  const navigate = useCallback(path => {
    window.history.pushState({}, '', path)
    setRoute(path)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog')
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data.palettes) && data.palettes.length > 0) {
        setPalettes(data.palettes)
        setSi(prev => (prev < data.palettes.length ? prev : 0))
      }
      if (Array.isArray(data.services) && data.services.length > 0) setServices(data.services)
      if (Array.isArray(data.gallery) && data.gallery.length > 0) setGallery(data.gallery)
      if (data.active_theme) setActiveTheme(data.active_theme)
      if (typeof data.visitor_count === 'number') setVisitorCount(data.visitor_count)
      if (Array.isArray(data.offers)) setOffers(data.offers)
      if (Array.isArray(data.blocked_dates)) setBlockedDates(data.blocked_dates)
      if (Array.isArray(data.booked_slots)) setBookedSlots(data.booked_slots)
      if (data.booking_window) setBookingWindow(data.booking_window)
      if (Array.isArray(data.instagram_media)) setInstagramMedia(data.instagram_media)
    } catch {
      // Gracefully fall back to bundled defaults if offline
    }
  }, [])

  useEffect(() => {
    fetchCatalog()
  }, [fetchCatalog])

  // Record 1 visit per browser session
  useEffect(() => {
    if (route === ADMIN_PATH) return
    const key = 'hn_visited_session'
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    fetch('/api/visit', { method: 'POST' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && typeof d.count === 'number') setVisitorCount(d.count)
      })
      .catch(() => {})
  }, [route])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme)
  }, [activeTheme])

  useEffect(() => {
    if (route !== '/') return
    const on = () => {
      const el = stage.current
      if (!el) return
      const max = el.offsetHeight - window.innerHeight
      if (max <= 0) return
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / max))
      prog.current = p
      setPhase(p < 0.14 ? 0 : p < 0.58 ? 1 : p < 0.7 ? 2 : 3)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [route])

  const scrollToSection = id => {
    setMobileMenuOpen(false)
    if (route !== '/') {
      navigate('/')
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120)
      return
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const toggleService = id => {
    setSelectedServiceIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const handleOrderPalette = palette => {
    setSelectedPaletteId(palette.id)
    scrollToSection('book')
  }

  const handleClaimOffer = offer => {
    setPreselectedNote(`Claiming offer: ${offer.title}${offer.discount_text ? ` (${offer.discount_text})` : ''}`)
    scrollToSection('book')
  }

  // Hidden Admin Vault Route (no public links point here)
  if (route === ADMIN_PATH) {
    return <AdminDashboard onBack={() => navigate('/')} onCatalogChanged={fetchCatalog} />
  }

  if (route === '/privacy-policy' || route === '/terms') {
    return <LegalPages page={route} onBack={() => navigate('/')} />
  }

  const themeBadge = FESTIVAL_THEMES[activeTheme]?.badge

  return (
    <main data-theme={activeTheme}>
      <FestivalDecor theme={activeTheme} />
      <header className="nav">
        <a
          href="/"
          className="logo-wrap"
          onClick={e => {
            e.preventDefault()
            navigate('/')
          }}
        >
          <span className="logo">Happy Nails</span>
          <span className="logo-sub">by Ayushi</span>
          <IndianFlag />
        </a>

        <nav className="nav-links" aria-label="Primary navigation">
          <button type="button" onClick={() => scrollToSection('services')}>
            Services
          </button>
          <button type="button" onClick={() => scrollToSection('gallery')}>
            Lookbook
          </button>
          <button type="button" onClick={() => scrollToSection('instagram')}>
            Instagram
          </button>
          <button type="button" className="nav-cta" onClick={() => scrollToSection('book')}>
            Book Now
          </button>
        </nav>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle menu"
          onClick={() => setMobileMenuOpen(v => !v)}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="mobile-drawer">
          <button type="button" onClick={() => scrollToSection('services')}>
            Studio Services &amp; Price List
          </button>
          <button type="button" onClick={() => scrollToSection('gallery')}>
            Client Lookbook
          </button>
          <button type="button" onClick={() => scrollToSection('instagram')}>
            Instagram ({STUDIO_INFO.instagramHandle})
          </button>
          <button type="button" onClick={() => scrollToSection('book')}>
            Book Appointment / Press-On Order
          </button>
        </div>
      )}

      {/* 3D Scroll-Driven Nail Stage */}
      <section ref={stage} className="stage">
        <div className="sticky">
          {themeBadge && <div className="festival-pill">{themeBadge}</div>}

          <div className="gl">
            <Suspense
              fallback={
                <div className="gl-loading">
                  <span>Loading 3D studio...</span>
                </div>
              }
            >
              {set && <Scene set={set} prog={prog} />}
            </Suspense>
          </div>

          <div className={`copy c0 ${phase === 0 ? 'on' : ''}`}>
            <span className="stage-eyebrow">
              <Sparkles size={13} /> {STUDIO_INFO.tagline}
            </span>
            <h1>
              Press-on gel,
              <br />
              finished by hand.
            </h1>
            <p>
              {set?.name} — {set?.subtitle}. Scroll to lift the nails.
            </p>
          </div>

          <div className={`copy c1 ${phase === 1 ? 'on' : ''}`}>
            <h2>Ten nails, one set.</h2>
            <p>Each design lifts off the card the way it will sit on your hand.</p>
          </div>

          {set && (
            <aside className={`panel ${phase === 3 ? 'on' : ''}`}>
              <div className="panel-head">
                <h2>{set.name}</h2>
                <span className="panel-price">₹{set.price_inr || 1200}/-</span>
              </div>
              <ul>
                {[...(set.layers || [])].reverse().map(l => (
                  <li key={l.label}>
                    <i style={{ background: l.color }} />
                    <div>
                      <b>{l.label}</b>
                      <span>{l.material}</span>
                      <em>{l.finish}</em>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="btn-primary panel-cta"
                onClick={() => handleOrderPalette(set)}
              >
                Order {set.name}
              </button>
            </aside>
          )}

          <nav className="sets" aria-label="Choose a 3D nail palette">
            {palettes.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className={i === si ? 'act' : ''}
                onClick={() => {
                  setSi(i)
                  setSelectedPaletteId(s.id)
                }}
              >
                <span className="swatch-dot" style={{ background: s.layers?.[1]?.color || '#C9A24B' }} />
                {s.name}
              </button>
            ))}
          </nav>
        </div>
      </section>

      <OffersSection offers={offers} onClaim={handleClaimOffer} />

      <ServicesSection
        services={services}
        selectedIds={selectedServiceIds}
        onToggleService={toggleService}
        onBookNow={() => scrollToSection('book')}
      />

      <GallerySection gallery={gallery} />

      <InstagramSection media={instagramMedia} />

      <InquirySection
        services={services}
        palettes={palettes}
        selectedServiceIds={selectedServiceIds}
        onToggleService={toggleService}
        selectedPaletteId={selectedPaletteId}
        onSelectPalette={setSelectedPaletteId}
        blockedDates={blockedDates}
        bookedSlots={bookedSlots}
        bookingWindow={bookingWindow}
        preselectedNote={preselectedNote}
        onInquirySubmitted={fetchCatalog}
        onNavigate={navigate}
      />

      <DiwaliFooterDiyas theme={activeTheme} />

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <span className="logo">Happy Nails</span>
            <span className="footer-by">by Ayushi · Nail Art &amp; Extension Studio</span>
            <p className="footer-tagline">
              Pretty Nails, Happy You. Hand-painted gel polish, extensions, acrylics, and custom 3D press-on sets.
            </p>
          </div>

          <div className="footer-col">
            <h4>Visit &amp; Contact</h4>
            <p>
              <MapPin size={15} /> {STUDIO_INFO.address}
            </p>
            <p>
              <Phone size={15} /> <a href={`tel:${STUDIO_INFO.phone}`}>+91 {STUDIO_INFO.phone}</a>
            </p>
            <p>
              <Clock size={15} /> {STUDIO_INFO.hours}
            </p>
            <div className="footer-social-row">
              <a
                href={`https://wa.me/${STUDIO_INFO.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-wa"
              >
                <MessageCircle size={15} /> WhatsApp
              </a>
              <a
                href={STUDIO_INFO.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-wa"
              >
                <Camera size={15} /> {STUDIO_INFO.instagramHandle}
              </a>
            </div>
          </div>

          <div className="footer-col">
            <h4>Explore &amp; Legal</h4>
            <button type="button" onClick={() => scrollToSection('services')}>
              Price List &amp; Services
            </button>
            <button type="button" onClick={() => scrollToSection('gallery')}>
              Client Lookbook
            </button>
            <button type="button" onClick={() => scrollToSection('book')}>
              Book Appointment
            </button>
            <button type="button" onClick={() => navigate('/privacy-policy')}>
              Privacy Policy (DPDPA)
            </button>
            <button type="button" onClick={() => navigate('/terms')}>
              Terms &amp; Conditions
            </button>
          </div>
        </div>

        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} {STUDIO_INFO.brand}. All rights reserved.</span>
          <div className="footer-meta-right">
            {visitorCount !== null && (
              <span className="visitor-pill" title="Total studio website visitors">
                <Eye size={13} /> {visitorCount.toLocaleString('en-IN')} Visitors
              </span>
            )}
            <a
              href="https://shristicodex.shristicodexpvt.workers.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="credit-link"
            >
              © Developed and handled by ShristiCodex
            </a>
          </div>
        </div>
      </footer>
    </main>
  )
}
