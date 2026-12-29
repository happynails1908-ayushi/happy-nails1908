import { Sparkles, Clock, Check, Plus } from 'lucide-react'

const CATEGORY_ORDER = ['Gel Polish', 'Extension', 'Acrylic', 'Add ons', 'Removal']

export function getDiscountedPrice(item) {
  const base = Number(item.price_inr || 0)
  const disc = Math.min(90, Math.max(0, Number(item.discount_percent || 0)))
  return Math.round(base * (1 - disc / 100))
}

export default function ServicesSection({ services, selectedIds, onToggleService, onBookNow }) {
  const grouped = CATEGORY_ORDER.map(cat => ({
    category: cat,
    items: services.filter(s => s.category === cat),
  })).filter(g => g.items.length > 0)

  const extraCats = [...new Set(services.map(s => s.category))].filter(c => !CATEGORY_ORDER.includes(c))
  for (const cat of extraCats) {
    grouped.push({ category: cat, items: services.filter(s => s.category === cat) })
  }

  return (
    <section id="services" className="section services-section">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">
            <Sparkles size={14} /> Studio Menu &amp; Pricing
          </span>
          <h2>Crafted for hands &amp; feet.</h2>
          <p className="section-sub">
            Transparent pricing in INR. Tap any service to add it to your booking inquiry.
          </p>
        </div>

        <div className="services-grid">
          {grouped.map(group => (
            <div key={group.category} className="service-category-card">
              <div className="service-cat-header">
                <h3>{group.category}</h3>
                <span className="cat-count">{group.items.length}</span>
              </div>
              <ul className="service-list">
                {group.items.map(item => {
                  const isSelected = selectedIds.includes(item.id)
                  const disc = Number(item.discount_percent || 0)
                  const finalPrice = getDiscountedPrice(item)
                  return (
                    <li key={item.id} className={`service-row ${isSelected ? 'selected' : ''}`}>
                      <div className="service-info">
                        <div className="service-title-line">
                          <strong>{item.name}</strong>
                          {disc > 0 && <span className="discount-badge">{disc}% OFF</span>}
                          {item.duration_mins ? (
                            <span className="duration-pill">
                              <Clock size={12} /> {item.duration_mins}m
                            </span>
                          ) : null}
                        </div>
                        {item.description && <p className="service-desc">{item.description}</p>}
                      </div>
                      <div className="service-action">
                        <div className="price-stack">
                          {disc > 0 && <span className="price-strike">₹{item.price_inr}/-</span>}
                          <span className="price-tag">₹{finalPrice}/-</span>
                        </div>
                        <button
                          type="button"
                          className={`select-btn ${isSelected ? 'active' : ''}`}
                          onClick={() => onToggleService(item.id)}
                          aria-pressed={isSelected}
                        >
                          {isSelected ? (
                            <>
                              <Check size={14} /> Added
                            </>
                          ) : (
                            <>
                              <Plus size={14} /> Add
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        {selectedIds.length > 0 && (
          <div className="floating-selection-bar">
            <span>
              <strong>{selectedIds.length}</strong> service{selectedIds.length > 1 ? 's' : ''} selected
            </span>
            <button type="button" className="btn-primary" onClick={onBookNow}>
              Proceed to Inquiry →
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
