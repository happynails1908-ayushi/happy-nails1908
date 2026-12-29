import { Tag, Sparkles } from 'lucide-react'

export default function OffersSection({ offers, onClaim }) {
  if (!offers || offers.length === 0) return null

  return (
    <section id="offers" className="section offers-section">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">
            <Tag size={14} /> Studio Specials
          </span>
          <h2>Limited-time offers.</h2>
        </div>

        <div className="offers-grid">
          {offers.map(offer => (
            <article key={offer.id} className={`offer-card ${offer.poster_url ? 'has-poster' : ''}`}>
              {offer.poster_url && (
                <div className="offer-poster">
                  <img src={offer.poster_url} alt={offer.title} loading="lazy" />
                </div>
              )}
              <div className="offer-body">
                <span className="gallery-badge inline">
                  <Sparkles size={11} /> {offer.badge || 'Studio Offer'}
                </span>
                <h3>{offer.title}</h3>
                {offer.discount_text && <strong className="offer-highlight">{offer.discount_text}</strong>}
                {offer.subtitle && <p>{offer.subtitle}</p>}
                {offer.valid_until && <span className="offer-valid">Valid until {offer.valid_until}</span>}
                <button type="button" className="btn-primary sm offer-cta" onClick={() => onClaim(offer)}>
                  Book This Offer →
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
