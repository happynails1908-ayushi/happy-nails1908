import { useRef, useState } from 'react'
import { X, ZoomIn } from 'lucide-react'

function TiltCard({ item, onOpen }) {
  const ref = useRef()
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const move = e => {
    if (reducedMotion || window.innerWidth < 768) return
    const b = ref.current.getBoundingClientRect()
    const x = (e.clientX - b.left) / b.width - 0.5
    const y = (e.clientY - b.top) / b.height - 0.5
    ref.current.style.transform = `perspective(900px) rotateY(${x * 12}deg) rotateX(${-y * 12}deg) scale(1.02)`
  }
  const leave = () => {
    if (ref.current) ref.current.style.transform = ''
  }

  return (
    <figure className="gallery-card">
      <div
        ref={ref}
        className="tilt"
        onMouseMove={move}
        onMouseLeave={leave}
        onClick={() => onOpen(item)}
        role="button"
        tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && onOpen(item)}
      >
        <img src={item.image_url} alt={item.title} loading="lazy" />
        <span className="shine" />
        <span className="gallery-badge">{item.category}</span>
        <span className="gallery-zoom" aria-hidden="true">
          <ZoomIn size={16} />
        </span>
      </div>
      <figcaption>
        <h3>{item.title}</h3>
        <p>{item.caption}</p>
      </figcaption>
    </figure>
  )
}

export default function GallerySection({ gallery }) {
  const [filter, setFilter] = useState('All')
  const [lightbox, setLightbox] = useState(null)

  const categories = ['All', ...new Set(gallery.map(g => g.category).filter(Boolean))]
  const filtered = filter === 'All' ? gallery : gallery.filter(g => g.category === filter)

  return (
    <section id="gallery" className="section gallery-section">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">Real Client Work</span>
          <h2>On the hand.</h2>
          <p className="section-sub">
            Every set is hand-painted and sculpted at our Anand studio. Tap any photo to inspect details.
          </p>
        </div>

        <div className="filter-pills" role="tablist" aria-label="Filter lookbook by category">
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={filter === cat}
              className={`pill-btn ${filter === cat ? 'active' : ''}`}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="gallery-grid">
          {filtered.map(item => (
            <TiltCard key={item.id} item={item} onOpen={setLightbox} />
          ))}
        </div>
      </div>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-modal="true">
          <div className="lightbox-inner" onClick={e => e.stopPropagation()}>
            <button type="button" className="lightbox-close" onClick={() => setLightbox(null)} aria-label="Close">
              <X size={20} />
            </button>
            <img src={lightbox.image_url} alt={lightbox.title} />
            <div className="lightbox-meta">
              <span className="gallery-badge inline">{lightbox.category}</span>
              <h3>{lightbox.title}</h3>
              <p>{lightbox.caption}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
