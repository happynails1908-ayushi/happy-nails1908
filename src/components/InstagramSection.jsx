import { ExternalLink, Camera } from 'lucide-react'
import { STUDIO_INFO } from '../data.js'

export default function InstagramSection({ media = [] }) {
  return (
    <section id="instagram" className="section insta-section">
      <div className="container">
        <div className="insta-banner">
          <div className="insta-info">
            <span className="eyebrow">
              <Camera size={14} /> {STUDIO_INFO.instagramHandle}
            </span>
            <h2>Follow our daily nail art &amp; reels.</h2>
            <p className="section-sub">
              Scan the QR code or tap below to see fresh sets, behind-the-scenes reels, and bridal bookings on
              Instagram.
            </p>
            <a
              href={STUDIO_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
            >
              <Camera size={16} /> Follow {STUDIO_INFO.instagramHandle} <ExternalLink size={14} />
            </a>
          </div>

          <a
            href={STUDIO_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="insta-qr-card"
            aria-label="Open Instagram profile"
          >
            <img src="/assets/insta-qr.png" alt="Instagram QR code for happyynails.19" loading="lazy" />
            <span>Scan to open Instagram</span>
          </a>
        </div>

        {media.length > 0 && (
          <div className="insta-media-grid">
            {media.map(item => (
              <figure key={item.id} className="insta-media-card">
                {item.media_type === 'video' ? (
                  <video src={item.url} controls playsInline preload="metadata" />
                ) : (
                  <img src={item.url} alt={item.title} loading="lazy" />
                )}
                <figcaption>
                  <strong>{item.title}</strong>
                  {item.caption && <span>{item.caption}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
