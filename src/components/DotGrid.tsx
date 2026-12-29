import { useEffect, useRef } from 'react'

type DotShape = 'circle' | 'square' | 'triangle' | 'diamond'

export interface DotGridProps {
  baseColor?: string
  activeColor?: string
  shape?: DotShape
  dotSize?: number
  gap?: number
  proximity?: number
  strength?: number
  bounce?: number
  tension?: number
  returnDuration?: number
  shockRadius?: number
  shockStrength?: number
  swell?: number
  stretch?: number
  glow?: number
  fade?: number
  intro?: boolean
  opacity?: number
  mouseInteraction?: boolean
  clickShock?: boolean
  className?: string
}

interface Dot {
  baseX: number
  baseY: number
  offsetX: number
  offsetY: number
  vx: number
  vy: number
  energy: number
  introDelay: number
}

interface RGB {
  r: number
  g: number
  b: number
}

function parseHex(hex: string): RGB {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean
  const value = Number.parseInt(full, 16)
  if (Number.isNaN(value)) return { r: 255, g: 255, b: 255 }
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

export default function DotGrid({
  baseColor = '#505050',
  activeColor = '#ffffff',
  shape = 'circle',
  dotSize = 3,
  gap = 18,
  proximity = 140,
  strength = 0.5,
  bounce = 0.25,
  tension = 0.4,
  returnDuration = 1.4,
  shockRadius = 210,
  shockStrength = 5,
  swell = 0.4,
  stretch = 0,
  glow = 0.25,
  fade = 0.5,
  intro = false,
  opacity = 1,
  mouseInteraction = false,
  clickShock = false,
  className = '',
}: DotGridProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const baseRGB = parseHex(baseColor)
    const activeRGB = parseHex(activeColor)
    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    let width = 0
    let height = 0
    let dots: Dot[] = []
    let rafId = 0
    let startTime = performance.now()
    let lastTime = startTime
    const mouse = { x: -9999, y: -9999, active: false }

    function buildGrid() {
      if (!container || !canvas || !ctx) return
      const rect = container.getBoundingClientRect()
      width = rect.width
      height = rect.height
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      dots = []
      const cols = Math.ceil(width / gap) + 1
      const rows = Math.ceil(height / gap) + 1
      const offsetX = (width - (cols - 1) * gap) / 2
      const offsetY = (height - (rows - 1) * gap) / 2
      const maxDist = Math.hypot(width, height) / 2

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const baseX = offsetX + col * gap
          const baseY = offsetY + row * gap
          const distFromCenter = Math.hypot(baseX - width / 2, baseY - height / 2)
          dots.push({
            baseX,
            baseY,
            offsetX: 0,
            offsetY: 0,
            vx: 0,
            vy: 0,
            energy: 0,
            introDelay: maxDist > 0 ? (distFromCenter / maxDist) * 0.45 : 0,
          })
        }
      }
      startTime = performance.now()
      lastTime = startTime
    }

    function toLocal(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect()
      return { x: clientX - rect.left, y: clientY - rect.top, rect }
    }

    function handlePointerMove(event: PointerEvent) {
      if (!mouseInteraction) return
      const { x, y, rect } = toLocal(event.clientX, event.clientY)
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
        mouse.active = false
        return
      }
      mouse.x = x
      mouse.y = y
      mouse.active = true
    }

    function handlePointerLeave() {
      mouse.active = false
    }

    function handlePointerDown(event: PointerEvent) {
      if (!clickShock) return
      const { x, y, rect } = toLocal(event.clientX, event.clientY)
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return

      for (const dot of dots) {
        const dx = dot.baseX + dot.offsetX - x
        const dy = dot.baseY + dot.offsetY - y
        const dist = Math.hypot(dx, dy)
        if (dist >= shockRadius) continue
        const falloff = 1 - dist / shockRadius
        const angle = dist > 0.001 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2
        const impulse = shockStrength * falloff * 1.4
        dot.vx += Math.cos(angle) * impulse
        dot.vy += Math.sin(angle) * impulse
        dot.energy = 1
      }
    }

    function drawShape(x: number, y: number, radius: number, scaleX: number, scaleY: number) {
      ctx!.beginPath()
      if (shape === 'square') {
        ctx!.rect(
          x - radius * scaleX,
          y - radius * scaleY,
          radius * 2 * scaleX,
          radius * 2 * scaleY,
        )
      } else if (shape === 'triangle') {
        ctx!.moveTo(x, y - radius * scaleY)
        ctx!.lineTo(x + radius * scaleX, y + radius * scaleY)
        ctx!.lineTo(x - radius * scaleX, y + radius * scaleY)
        ctx!.closePath()
      } else if (shape === 'diamond') {
        ctx!.moveTo(x, y - radius * scaleY)
        ctx!.lineTo(x + radius * scaleX, y)
        ctx!.lineTo(x, y + radius * scaleY)
        ctx!.lineTo(x - radius * scaleX, y)
        ctx!.closePath()
      } else {
        ctx!.ellipse(x, y, radius * scaleX, radius * scaleY, 0, 0, Math.PI * 2)
      }
      ctx!.fill()
    }

    // Spring constants tuned by return duration, tension and bounce
    const springK = Math.max(0.002, tension * (1.4 / Math.max(0.2, returnDuration)) ** 2 * 0.055)
    const damping = Math.min(0.96, Math.max(0.6, 1 - bounce * 0.28))
    const energyDecay = Math.max(0.01, fade * 0.11)
    const introDuration = 1200

    function frame(now: number) {
      const dtMs = Math.min(50, Math.max(1, now - lastTime))
      const dt = dtMs / 16.6667
      lastTime = now
      const introProgress = intro && !reducedMotion ? Math.min(1, (now - startTime) / introDuration) : 1

      ctx!.clearRect(0, 0, width, height)

      const radiusBase = dotSize / 2

      for (const dot of dots) {
        // Mouse repulsion
        if (mouseInteraction && mouse.active) {
          const dx = dot.baseX + dot.offsetX - mouse.x
          const dy = dot.baseY + dot.offsetY - mouse.y
          const dist = Math.hypot(dx, dy)
          if (dist < proximity && dist > 0.001) {
            const force = (1 - dist / proximity) * strength
            dot.vx += (dx / dist) * force * 1.5 * dt
            dot.vy += (dy / dist) * force * 1.5 * dt
            dot.energy = Math.max(dot.energy, 1 - dist / proximity)
          }
        }

        // Spring back to base position
        dot.vx = (dot.vx - dot.offsetX * springK * dt) * damping ** dt
        dot.vy = (dot.vy - dot.offsetY * springK * dt) * damping ** dt
        dot.offsetX += dot.vx * dt
        dot.offsetY += dot.vy * dt
        dot.energy *= (1 - energyDecay) ** dt
        if (dot.energy < 0.001) dot.energy = 0

        let introAlpha = 1
        let introScale = 1
        if (introProgress < 1) {
          introAlpha = Math.max(
            0,
            Math.min(1, (introProgress - dot.introDelay) / (1 - dot.introDelay)),
          )
          introScale = 0.4 + 0.6 * introAlpha
        }
        if (introAlpha <= 0) continue

        const energy = Math.min(1, dot.energy)
        const r = baseRGB.r + (activeRGB.r - baseRGB.r) * energy
        const g = baseRGB.g + (activeRGB.g - baseRGB.g) * energy
        const b = baseRGB.b + (activeRGB.b - baseRGB.b) * energy
        const x = dot.baseX + dot.offsetX
        const y = dot.baseY + dot.offsetY
        const radius = radiusBase * (1 + swell * energy) * introScale
        const scaleX = 1 + stretch * Math.abs(dot.vx) * 0.12
        const scaleY = 1 + stretch * Math.abs(dot.vy) * 0.12

        if (glow > 0 && energy > 0.01) {
          const glowRadius = Math.max(radius * 4, dotSize * gap)
          const gradient = ctx!.createRadialGradient(x, y, 0, x, y, glowRadius)
          gradient.addColorStop(
            0,
            `rgba(${Math.round(activeRGB.r)}, ${Math.round(activeRGB.g)}, ${Math.round(activeRGB.b)}, ${(glow * energy * introAlpha).toFixed(3)})`,
          )
          gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
          ctx!.fillStyle = gradient
          ctx!.beginPath()
          ctx!.arc(x, y, glowRadius, 0, Math.PI * 2)
          ctx!.fill()
        }

        ctx!.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${(opacity * introAlpha).toFixed(3)})`
        drawShape(x, y, radius, scaleX, scaleY)
      }

      rafId = window.requestAnimationFrame(frame)
    }

    buildGrid()
    const observer = new ResizeObserver(buildGrid)
    observer.observe(container)

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    document.documentElement.addEventListener('mouseleave', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)

    rafId = window.requestAnimationFrame(frame)

    return () => {
      window.cancelAnimationFrame(rafId)
      observer.disconnect()
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      document.documentElement.removeEventListener('mouseleave', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
    }
  }, [
    baseColor,
    activeColor,
    shape,
    dotSize,
    gap,
    proximity,
    strength,
    bounce,
    tension,
    returnDuration,
    shockRadius,
    shockStrength,
    swell,
    stretch,
    glow,
    fade,
    intro,
    opacity,
    mouseInteraction,
    clickShock,
  ])

  return (
    <div ref={containerRef} className={`relative h-full w-full overflow-hidden ${className}`}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}
