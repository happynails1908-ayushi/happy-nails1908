// Lightweight GPU-only SVG/CSS festival decorations (zero JS loops, mobile-smooth)
const KITES = [
  { color: '#FF6B35', tail: '#F7C948', top: '12%', delay: '0s', dur: '18s', scale: 0.9 },
  { color: '#1E88E5', tail: '#FF4081', top: '26%', delay: '-5s', dur: '22s', scale: 0.75 },
  { color: '#E91E63', tail: '#4CAF50', top: '42%', delay: '-9s', dur: '20s', scale: 0.85 },
  { color: '#F59E0B', tail: '#00ACC1', top: '62%', delay: '-3s', dur: '24s', scale: 0.7 },
  { color: '#8E24AA', tail: '#FFD54F', top: '76%', delay: '-12s', dur: '19s', scale: 0.8 },
]

function KiteSvg({ color, tail }) {
  return (
    <svg viewBox="0 0 64 90" width="52" height="72" fill="none">
      <polygon points="32,4 58,28 32,56 6,28" fill={color} stroke="#fff" strokeWidth="1.5" />
      <line x1="32" y1="4" x2="32" y2="56" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
      <path d="M6,28 Q32,16 58,28" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" fill="none" />
      <polygon points="32,56 26,66 38,66" fill={tail} />
      <path d="M32,66 Q24,74 34,82 Q40,86 30,90" stroke={tail} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

function ChandelierSvg() {
  return (
    <svg viewBox="0 0 120 110" width="96" height="88" fill="none">
      <line x1="60" y1="0" x2="60" y2="24" stroke="#D4AF37" strokeWidth="2.5" />
      <circle cx="60" cy="26" r="5" fill="#F7D06B" />
      <path d="M22,52 Q60,72 98,52" stroke="#D4AF37" strokeWidth="2" fill="none" />
      <path d="M34,36 Q60,54 86,36" stroke="#D4AF37" strokeWidth="1.5" fill="none" />
      {[22, 40, 60, 80, 98].map((x, idx) => (
        <g key={x}>
          <line x1={x} y1={idx === 2 ? 26 : 48} x2={x} y2="70" stroke="#D4AF37" strokeWidth="1.2" />
          <ellipse cx={x} cy="73" rx="4.5" ry="7" fill="#FFE082" opacity="0.9" />
          <ellipse cx={x} cy="73" rx="2.5" ry="4" fill="#FFF8E1" />
        </g>
      ))}
    </svg>
  )
}

function MaaDurgaSvg() {
  return (
    <svg viewBox="0 0 96 96" width="76" height="76" fill="none">
      {/* Radiant Golden Halo */}
      <circle cx="48" cy="48" r="42" fill="rgba(240, 180, 41, 0.14)" stroke="#D4AF37" strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx="48" cy="48" r="34" fill="rgba(184, 29, 101, 0.08)" />
      {/* Mukut (Crown) */}
      <path d="M30 34 L36 16 L43 26 L48 10 L53 26 L60 16 L66 34 Z" fill="#E5A93B" stroke="#7A113D" strokeWidth="1.4" />
      <circle cx="48" cy="10" r="2.5" fill="#B81D65" />
      {/* Face */}
      <path d="M32 34 C32 54 39 66 48 68 C57 66 64 54 64 34 Z" fill="#FCE5D4" stroke="#8E1949" strokeWidth="1.3" />
      {/* Third Eye & Kumkum Bindi */}
      <path d="M48 36 L45.5 41 L48 43 L50.5 41 Z" fill="#D9264E" />
      <circle cx="48" cy="46" r="2.4" fill="#C9184A" />
      {/* Lotus Eyes */}
      <path d="M37 47 Q41 44 45 47 Q41 50 37 47 Z" fill="#2A0B24" />
      <path d="M51 47 Q55 44 59 47 Q55 50 51 47 Z" fill="#2A0B24" />
      {/* Nose Ring (Nath) & Smile */}
      <circle cx="52.5" cy="54" r="3.5" stroke="#E5A93B" strokeWidth="1.3" fill="none" />
      <path d="M43 57 Q48 61 53 57" stroke="#A61B46" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {/* Earrings */}
      <circle cx="30" cy="48" r="3" fill="#E5A93B" />
      <circle cx="66" cy="48" r="3" fill="#E5A93B" />
    </svg>
  )
}

export function DandiyaPairSvg({ size = 48 }) {
  return (
    <svg viewBox="0 0 72 72" width={size} height={size} fill="none" className="dandiya-3d">
      <defs>
        <linearGradient id="dandiya1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#880E4F" />
          <stop offset="35%" stopColor="#EC407A" />
          <stop offset="65%" stopColor="#F48FB1" />
          <stop offset="100%" stopColor="#880E4F" />
        </linearGradient>
        <linearGradient id="dandiya2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="35%" stopColor="#F59E0B" />
          <stop offset="65%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <radialGradient id="dandiyaKnob" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFF8E1" />
          <stop offset="50%" stopColor="#FFD54F" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
      </defs>
      {/* Stick 1 (behind) */}
      <g transform="rotate(-30 36 36)">
        <rect x="31" y="8" width="10" height="54" rx="5" fill="url(#dandiya1)" stroke="#FFD54F" strokeWidth="1" />
        <path d="M31 20 L41 24 M31 32 L41 36 M31 44 L41 48" stroke="#FFE082" strokeWidth="2.2" />
        <path d="M31 26 L41 30 M31 38 L41 42" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.85" />
        <circle cx="36" cy="8" r="5" fill="url(#dandiyaKnob)" />
        <circle cx="36" cy="61" r="4.5" fill="url(#dandiyaKnob)" />
      </g>
      {/* Stick 2 (front) */}
      <g transform="rotate(30 36 36)">
        <rect x="31" y="8" width="10" height="54" rx="5" fill="url(#dandiya2)" stroke="#FFF8E1" strokeWidth="1" />
        <path d="M31 20 L41 24 M31 32 L41 36 M31 44 L41 48" stroke="#9C27B0" strokeWidth="2.2" />
        <path d="M31 26 L41 30 M31 38 L41 42" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.85" />
        <circle cx="36" cy="8" r="5" fill="url(#dandiyaKnob)" />
        <circle cx="36" cy="61" r="4.5" fill="url(#dandiyaKnob)" />
      </g>
    </svg>
  )
}

function MarigoldToran() {
  return (
    <div className="toran-row" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} className="toran-bell" style={{ animationDelay: `${(i % 4) * 0.3}s` }} />
      ))}
    </div>
  )
}

export function DiyaSvg() {
  return (
    <svg viewBox="0 0 72 64" width="52" height="46" fill="none" className="diya-3d">
      <defs>
        <radialGradient id="diyaAura" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#FFE082" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#FF9800" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FF6F00" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="diyaFlame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFDE7" />
          <stop offset="45%" stopColor="#FFD54F" />
          <stop offset="100%" stopColor="#EF6C00" />
        </linearGradient>
        <linearGradient id="diyaBowl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D97736" />
          <stop offset="45%" stopColor="#A0401A" />
          <stop offset="100%" stopColor="#5C1D09" />
        </linearGradient>
        <linearGradient id="diyaRim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B8860B" />
          <stop offset="50%" stopColor="#FFE082" />
          <stop offset="100%" stopColor="#9A6B12" />
        </linearGradient>
      </defs>
      {/* Volumetric Aura */}
      <circle cx="36" cy="21" r="20" fill="url(#diyaAura)" className="diya-glow" />
      {/* 3D Flame */}
      <path d="M36 5 C42 15 43 24 36 29 C29 24 30 15 36 5 Z" fill="url(#diyaFlame)" className="diya-flame" />
      <path d="M36 13 C38.8 18 39 23 36 26.5 C33 23 33.2 18 36 13 Z" fill="#FFFFFF" opacity="0.9" />
      {/* Ground shadow */}
      <ellipse cx="36" cy="54" rx="22" ry="4" fill="rgba(0,0,0,0.35)" />
      {/* 3D Clay Bowl */}
      <path d="M11 33 Q36 55 61 33 Q56 50 36 52 Q16 50 11 33 Z" fill="url(#diyaBowl)" stroke="url(#diyaRim)" strokeWidth="1.6" />
      {/* Specular highlight on clay */}
      <path d="M17 38 Q26 46 36 47" stroke="rgba(255,224,178,0.45)" strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* Oil basin & gold rim */}
      <ellipse cx="36" cy="33" rx="25" ry="6.5" fill="#4A1708" stroke="url(#diyaRim)" strokeWidth="1.6" />
      <ellipse cx="36" cy="33.5" rx="19" ry="4" fill="#7A2D12" />
    </svg>
  )
}

export function FestivalDecor({ theme }) {
  if (!theme || theme === 'default') return null

  if (theme === 'uttarayan') {
    return (
      <div className="festival-layer uttarayan-layer" aria-hidden="true">
        {KITES.map((k, i) => (
          <div
            key={i}
            className="flying-kite"
            style={{
              top: k.top,
              animationDuration: k.dur,
              animationDelay: k.delay,
              transform: `scale(${k.scale})`,
            }}
          >
            <KiteSvg color={k.color} tail={k.tail} />
          </div>
        ))}
      </div>
    )
  }

  if (theme === 'holi') {
    return (
      <div className="festival-layer holi-layer" aria-hidden="true">
        <span className="gulal-blob b1" />
        <span className="gulal-blob b2" />
        <span className="gulal-blob b3" />
        <span className="gulal-blob b4" />
      </div>
    )
  }

  if (theme === 'diwali') {
    return (
      <div className="festival-layer diwali-layer" aria-hidden="true">
        <div className="diwali-garland" />
        <div className="chandelier left">
          <ChandelierSvg />
        </div>
        <div className="chandelier right">
          <ChandelierSvg />
        </div>
      </div>
    )
  }

  if (theme === 'navratri') {
    return (
      <div className="festival-layer navratri-layer" aria-hidden="true">
        <MarigoldToran />
        <div className="durga-header-badge festival-portrait-badge">
          <img src="/assets/festival-durga.jpg" alt="Maa Durga" />
        </div>
        <div className="dandiya-side left d1"><DandiyaPairSvg size={42} /></div>
        <div className="dandiya-side left d2"><DandiyaPairSvg size={36} /></div>
        <div className="dandiya-side right d1"><DandiyaPairSvg size={42} /></div>
        <div className="dandiya-side right d2"><DandiyaPairSvg size={36} /></div>
      </div>
    )
  }

  if (theme === 'ganesh_chaturthi') {
    return (
      <div className="festival-layer" aria-hidden="true">
        <MarigoldToran />
        <div className="durga-header-badge festival-portrait-badge">
          <img src="/assets/festival-ganesh.jpg" alt="Ganpati Bappa" />
        </div>
      </div>
    )
  }

  if (theme === 'ram_navami') {
    return (
      <div className="festival-layer" aria-hidden="true">
        <MarigoldToran />
        <div className="durga-header-badge festival-portrait-badge">
          <img src="/assets/festival-ram.jpg" alt="Shri Ram" />
        </div>
      </div>
    )
  }

  if (theme === 'mahashivratri') {
    return (
      <div className="festival-layer ny-layer" aria-hidden="true">
        <div className="durga-header-badge festival-portrait-badge shiv-badge">
          <img src="/assets/festival-shiv.jpg" alt="Bhagwan Shiv" />
        </div>
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className="ny-sparkle"
            style={{
              left: `${(i * 8 + 6) % 95}%`,
              top: `${(i * 11 + 10) % 85}%`,
              animationDelay: `${(i * 0.4) % 3}s`,
            }}
          />
        ))}
      </div>
    )
  }

  if (theme === 'janmashtami') {
    return (
      <div className="festival-layer ny-layer" aria-hidden="true">
        <div className="durga-header-badge festival-portrait-badge krishna-badge">
          <img src="/assets/festival-krishna.jpg" alt="Shri Krishna" />
        </div>
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className="ny-sparkle"
            style={{
              left: `${(i * 8 + 6) % 95}%`,
              top: `${(i * 11 + 10) % 85}%`,
              animationDelay: `${(i * 0.4) % 3}s`,
            }}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="festival-layer ny-layer" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          className="ny-sparkle"
          style={{
            left: `${(i * 7 + 5) % 95}%`,
            top: `${(i * 13 + 8) % 85}%`,
            animationDelay: `${(i * 0.4) % 3}s`,
          }}
        />
      ))}
    </div>
  )
}

export function DiwaliFooterDiyas({ theme }) {
  if (theme === 'navratri') {
    return (
      <div className="diwali-footer-diyas navratri-footer" aria-hidden="true">
        <DandiyaPairSvg size={38} />
        <DiyaSvg />
        <DandiyaPairSvg size={38} />
        <DiyaSvg />
        <DandiyaPairSvg size={38} />
      </div>
    )
  }
  if (theme !== 'diwali' && theme !== 'ganesh_chaturthi') return null
  return (
    <div className="diwali-footer-diyas" aria-hidden="true">
      {[0, 1, 2, 3, 4].map(i => (
        <DiyaSvg key={i} />
      ))}
    </div>
  )
}
