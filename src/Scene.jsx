import { Component, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture, Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'

const W = 3
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a, b, t) => a + (b - a) * t

let _almondMask = null
function getAlmondMask() {
  if (_almondMask) return _almondMask
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 192
  const g = c.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 192)
  g.fillStyle = '#fff'
  g.beginPath()
  g.moveTo(64, 4)
  g.bezierCurveTo(112, 4, 126, 60, 112, 110)
  g.bezierCurveTo(100, 160, 80, 190, 64, 190)
  g.bezierCurveTo(48, 190, 28, 160, 16, 110)
  g.bezierCurveTo(2, 60, 16, 4, 64, 4)
  g.fill()
  _almondMask = new THREE.CanvasTexture(c)
  return _almondMask
}

// Generate a luxury studio display card texture for procedural palettes
const _proceduralCache = new Map()
function getProceduralCardTexture(set) {
  const key = `${set.id}:${JSON.stringify(set.layers || [])}`
  if (_proceduralCache.has(key)) return _proceduralCache.get(key)

  const size = 1024
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')

  // Warm ivory studio card background
  const bg = g.createLinearGradient(0, 0, size, size)
  bg.addColorStop(0, '#FCF9F5')
  bg.addColorStop(1, '#EFE7DC')
  g.fillStyle = bg
  g.fillRect(0, 0, size, size)

  // Subtle double gold border
  g.strokeStyle = 'rgba(185, 133, 116, 0.28)'
  g.lineWidth = 3
  g.strokeRect(28, 28, size - 56, size - 56)

  // Header & Footer text on the card
  g.fillStyle = '#1A1517'
  g.textAlign = 'center'
  g.font = 'italic 300 44px Georgia, serif'
  g.fillText('Happy Nails', size / 2, 125)
  g.font = '500 18px sans-serif'
  g.fillStyle = '#7A6D67'
  g.fillText('BY AYUSHI · STUDIO EDITION', size / 2, 162)

  g.font = 'italic 300 26px Georgia, serif'
  g.fillStyle = '#4A3E3B'
  g.fillText(set.name || 'Custom Set', size / 2, size - 82)

  // Adhesive tape strips behind the 2 rows
  const [gx0, gy0, gx1, gy1] = set.nails_grid || [0.12, 0.22, 0.88, 0.84]
  const px = (gx1 - gx0) / 5
  const py = (gy1 - gy0) / 2
  g.fillStyle = 'rgba(225, 214, 200, 0.55)'
  for (let r = 0; r < 2; r++) {
    const cy = (gy0 + (r + 0.5) * py) * size
    g.fillRect(gx0 * size + 16, cy - 14, (gx1 - gx0) * size - 32, 28)
  }

  const baseColor = set.layers?.[0]?.color || '#F4E7EE'
  const mainColor = set.layers?.[1]?.color || '#C9A24B'
  const artColor = set.layers?.[2]?.color || '#FFFFFF'
  const isFrench = set.id === 'butter' || (set.subtitle || '').toLowerCase().includes('french')

  // Draw 10 almond nails in the 5x2 grid
  for (let i = 0; i < 10; i++) {
    const col = i % 5
    const row = (i / 5) | 0
    const x = (gx0 + (col + 0.5) * px) * size
    const y = (gy0 + (row + 0.5) * py) * size
    const nw = px * size * 0.72
    const nh = py * size * 0.82

    g.save()
    g.translate(x, y)

    // Nail almond path
    g.beginPath()
    g.moveTo(0, -nh / 2)
    g.bezierCurveTo(nw * 0.45, -nh / 2, nw * 0.55, -nh * 0.08, nw * 0.42, nh * 0.22)
    g.bezierCurveTo(nw * 0.3, nh * 0.44, nw * 0.14, nh * 0.5, 0, nh * 0.5)
    g.bezierCurveTo(-nw * 0.14, nh * 0.5, -nw * 0.3, nh * 0.44, -nw * 0.42, nh * 0.22)
    g.bezierCurveTo(-nw * 0.55, -nh * 0.08, -nw * 0.45, -nh / 2, 0, -nh / 2)
    g.closePath()

    // Soft drop shadow
    g.shadowColor = 'rgba(26, 21, 23, 0.22)'
    g.shadowBlur = 14
    g.shadowOffsetY = 6
    g.fillStyle = isFrench ? baseColor : mainColor
    g.fill()
    g.shadowColor = 'transparent'

    // Clip to nail interior for gradients & art
    g.clip()

    if (isFrench) {
      // French tip arc at top
      g.fillStyle = mainColor
      g.beginPath()
      g.ellipse(0, -nh * 0.36, nw * 0.55, nh * 0.22, 0, 0, Math.PI * 2)
      g.fill()
    } else {
      // Cat-eye / velvet diagonal shimmer
      const shimmer = g.createLinearGradient(-nw / 2, -nh / 2, nw / 2, nh / 2)
      shimmer.addColorStop(0, 'rgba(255,255,255,0.05)')
      shimmer.addColorStop(0.45, 'rgba(255,255,255,0.38)')
      shimmer.addColorStop(0.65, 'rgba(0,0,0,0.08)')
      shimmer.addColorStop(1, 'rgba(255,255,255,0.12)')
      g.fillStyle = shimmer
      g.fillRect(-nw, -nh, nw * 2, nh * 2)
    }

    // Art accents (starbursts / chrome lines / pearls) on alternating nails
    g.strokeStyle = artColor
    g.fillStyle = artColor
    g.lineWidth = 2.6
    if (i % 2 === 0) {
      // Minimalist chrome curve
      g.beginPath()
      g.moveTo(-nw * 0.28, -nh * 0.15)
      g.quadraticCurveTo(nw * 0.05, nh * 0.15, nw * 0.3, -nh * 0.08)
      g.stroke()
    }
    if (i === 2 || i === 7) {
      // Starburst / pearl accent on hero & accent nails
      g.beginPath()
      g.moveTo(0, -14); g.lineTo(0, 14)
      g.moveTo(-11, 0); g.lineTo(11, 0)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, 3.5, 0, Math.PI * 2)
      g.fill()
    }

    // Glossy top-coat specular highlight
    const gloss = g.createLinearGradient(-nw * 0.3, -nh * 0.4, 0, nh * 0.2)
    gloss.addColorStop(0, 'rgba(255,255,255,0.45)')
    gloss.addColorStop(0.5, 'rgba(255,255,255,0.08)')
    gloss.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gloss
    g.beginPath()
    g.ellipse(-nw * 0.14, -nh * 0.1, nw * 0.12, nh * 0.32, -0.18, 0, Math.PI * 2)
    g.fill()

    g.restore()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  _proceduralCache.set(key, tex)
  return tex
}

function nailGeo(u0, v0, u1, v1, w, h) {
  const g = new THREE.PlaneGeometry(w, h, 10, 14)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, 0.12 * (1 - Math.pow((2 * p.getX(i)) / w, 2)))
    uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i))
  }
  g.computeVertexNormals()
  return g
}

function PhotoCardStage({ set, prog }) {
  const card = useTexture(set.card_image)
  card.colorSpace = THREE.SRGBColorSpace
  card.anisotropy = 8
  return <StageMesh set={set} prog={prog} card={card} />
}

function ProceduralCardStage({ set, prog }) {
  const card = useMemo(() => getProceduralCardTexture(set), [set])
  return <StageMesh set={set} prog={prog} card={card} />
}

function StageMesh({ set, prog, card }) {
  const mask = useMemo(getAlmondMask, [])
  const aspect = Number(set.aspect) || 1.0
  const H = W * aspect
  const [gx0, gy0, gx1, gy1] = Array.isArray(set.nails_grid) ? set.nails_grid : [0.12, 0.22, 0.88, 0.84]
  const px = (gx1 - gx0) / 5
  const py = (gy1 - gy0) / 2
  const heroIdx = Number.isInteger(set.hero_index) ? set.hero_index : 2

  const nails = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const c = i % 5
        const r = (i / 5) | 0
        const x0 = gx0 + c * px
        const y0 = gy0 + r * py
        return {
          c,
          r,
          w: px * W,
          h: py * H,
          ox: (x0 + px / 2 - 0.5) * W,
          oy: (0.5 - (y0 + py / 2)) * H,
          geo: nailGeo(x0, 1 - (y0 + py), x0 + px, 1 - y0, px * W, py * H),
        }
      }),
    [gx0, gy0, px, py, H]
  )

  const hero = nails[heroIdx] || nails[2]
  const flatGeo = useMemo(() => nailGeo(0, 0, 1, 1, hero.w, hero.h), [hero.w, hero.h])

  useEffect(() => {
    return () => {
      nails.forEach(n => n.geo.dispose())
      flatGeo.dispose()
    }
  }, [nails, flatGeo])

  const group = useRef()
  const cardRef = useRef()
  const stack = useRef()
  const nr = useRef([])
  const lr = useRef([])
  const sm = useRef(0)
  const { size } = useThree()
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  useFrame(({ clock, pointer }, dt) => {
    const t = reducedMotion ? 0 : clock.elapsedTime
    const asp = size.width / size.height
    sm.current += (prog.current - sm.current) * Math.min(1, dt * 4)
    const p = sm.current
    const s = Math.min(1, (5.67 * asp * 0.9) / 4.8) * (asp > 1.3 ? 1.12 : asp < 0.7 ? 0.92 : 1)
    const g = group.current
    if (!g) return
    g.scale.setScalar(s)
    g.rotation.y = lerp(g.rotation.y, reducedMotion ? 0 : pointer.x * 0.22, 0.05)
    g.rotation.x = lerp(g.rotation.x, reducedMotion ? 0 : -pointer.y * 0.12, 0.05)

    const raw = clamp((p - 0.16) / 0.3)
    const conv = ease(clamp((p - 0.6) / 0.12))
    const ex = ease(clamp((p - 0.7) / 0.22))

    const cm = cardRef.current
    if (cm) {
      cm.position.z = -raw * 2.5
      cm.rotation.x = 0.04 + raw * 0.3
      cm.material.opacity = (1 - raw * 0.9) * (1 - conv)
      cm.visible = cm.material.opacity > 0.01
    }

    nails.forEach((n, i) => {
      const m = nr.current[i]
      if (!m) return
      const q = ease(clamp(raw * 1.4 - i * 0.04))
      const tx = (n.c - 2) * 1.05
      const tz = 1 + (2 - Math.abs(n.c - 2)) * 0.2
      const isHero = i === heroIdx
      m.position.set(
        lerp(lerp(n.ox, tx, q), 0, conv),
        lerp(lerp(n.oy, (0.5 - n.r) * 1.9, q), 0, conv),
        lerp(lerp(0.03, tz, q), 0.5, conv)
      )
      m.rotation.set(
        Math.sin(t * 0.6 + i) * 0.2 * q + (1 - q) * 0.04,
        Math.sin(t * 0.8 + i * 0.7) * 0.55 * q,
        Math.sin(t * 0.5 + i) * 0.06 * q
      )
      const sc = lerp(1, 1.9, q) * (isHero ? lerp(1, 1.25, conv) : 1 - conv)
      m.scale.setScalar(Math.max(sc, 0.0001))
      m.visible = !(isHero && conv > 0.99) && sc > 0.01
    })

    const st = stack.current
    if (st) {
      st.visible = conv > 0.99
      const wide = asp > 1
      st.position.set(wide ? -1.2 * ex : 0, wide ? 0 : 0.75 * ex, 0.5)
      st.rotation.set(-0.35 * ex, 0.6 * ex + Math.sin(t * 0.5) * 0.08 * ex, 0)
      st.scale.setScalar(wide ? 1.9 * 1.25 : 1.55)
      lr.current.forEach((m, k) => {
        if (m) m.position.z = (k - 1.5) * 0.5 * ex
      })
    }
  })

  const layers = set.layers || []
  const c0 = layers[0]?.color || '#F1EEE9'
  const c1 = layers[1]?.color || '#B9BBBF'

  return (
    <group ref={group}>
      <mesh ref={cardRef}>
        <planeGeometry args={[W, H]} />
        <meshPhysicalMaterial map={card} roughness={0.9} transparent />
      </mesh>
      {nails.map((n, i) => (
        <mesh key={i} ref={el => (nr.current[i] = el)} geometry={n.geo} position={[n.ox, n.oy, 0.03]}>
          <meshPhysicalMaterial
            map={card}
            alphaMap={mask}
            transparent
            alphaTest={0.4}
            side={THREE.DoubleSide}
            roughness={0.28}
            clearcoat={1}
            clearcoatRoughness={0.05}
            envMapIntensity={1.35}
          />
        </mesh>
      ))}
      <group ref={stack} visible={false}>
        <mesh ref={el => (lr.current[0] = el)} geometry={flatGeo}>
          <meshPhysicalMaterial color={c0} alphaMap={mask} transparent opacity={0.9} roughness={0.25} clearcoat={1} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={el => (lr.current[1] = el)} geometry={flatGeo}>
          <meshPhysicalMaterial color={c1} alphaMap={mask} transparent opacity={0.92} roughness={0.2} clearcoat={1} metalness={0.15} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={el => (lr.current[2] = el)} geometry={hero.geo}>
          <meshPhysicalMaterial map={card} alphaMap={mask} transparent alphaTest={0.4} roughness={0.3} clearcoat={1} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={el => (lr.current[3] = el)} geometry={flatGeo}>
          <meshPhysicalMaterial color="#ffffff" alphaMap={mask} transparent opacity={0.22} roughness={0} clearcoat={1} envMapIntensity={2.5} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

function GlintLight() {
  const light = useRef()
  useFrame(({ clock }) => {
    if (!light.current) return
    const t = clock.elapsedTime * 0.45
    light.current.position.set(Math.sin(t) * 4, 3, Math.cos(t) * 4)
  })
  return <pointLight ref={light} intensity={14} distance={16} color="#fff7eb" />
}

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="gl-fallback">
          <p>3D preview unavailable on this device.</p>
        </div>
      )
    }
    return this.props.children
  }
}

export default function Scene({ set, prog }) {
  const isProcedural = !set.card_image || set.card_image.startsWith('procedural:')
  return (
    <WebGLErrorBoundary>
      <Canvas flat dpr={[1, 1.5]} camera={{ position: [0, 0, 9], fov: 35 }}>
        <ambientLight intensity={1.4} />
        <directionalLight position={[3, 4, 5]} intensity={1.2} />
        <GlintLight />
        <Environment frames={1} resolution={128}>
          <Lightformer form="rect" intensity={4.5} position={[0, 3, 4]} scale={[8, 1.5, 1]} />
          <Lightformer form="rect" intensity={3} position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
          <Lightformer form="rect" intensity={3} position={[5, 1, -2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
        </Environment>
        {isProcedural ? (
          <ProceduralCardStage key={set.id} set={set} prog={prog} />
        ) : (
          <PhotoCardStage key={set.id} set={set} prog={prog} />
        )}
      </Canvas>
    </WebGLErrorBoundary>
  )
}
