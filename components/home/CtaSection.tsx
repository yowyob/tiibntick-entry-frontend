'use client'

import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'

type FleetKind = 'car' | 'moto' | 'truck'

/**
 * Straight dual-carriageway map.
 * Each corridor has two lane paths (A = forward, B = reverse) so traffic never shares a track.
 */
const CORRIDORS = {
  h1: { y: 100, width: 78, laneGap: 18 },
  h2: { y: 300, width: 86, laneGap: 20 },
  h3: { y: 500, width: 78, laneGap: 18 },
  v1: { x: 280, width: 72, laneGap: 16 },
  v2: { x: 900, width: 68, laneGap: 16 },
} as const

type CorridorKey = keyof typeof CORRIDORS

/** One vehicle per lane segment — staggered so they never stack. */
const FLEET: Array<{
  kind: FleetKind
  corridor: CorridorKey
  /** A = mount / left→right or top→bottom ; B = descend / opposite */
  lane: 'A' | 'B'
  delay: string
  duration: string
  scale: number
}> = [
  { kind: 'car', corridor: 'h1', lane: 'A', delay: '0s', duration: '22s', scale: 1 },
  { kind: 'truck', corridor: 'h1', lane: 'B', delay: '-11s', duration: '28s', scale: 1.12 },
  { kind: 'moto', corridor: 'h2', lane: 'A', delay: '-4s', duration: '16s', scale: 0.88 },
  { kind: 'car', corridor: 'h2', lane: 'B', delay: '-14s', duration: '24s', scale: 1 },
  { kind: 'truck', corridor: 'h3', lane: 'A', delay: '-7s', duration: '30s', scale: 1.1 },
  { kind: 'moto', corridor: 'h3', lane: 'B', delay: '-2s', duration: '18s', scale: 0.85 },
  { kind: 'car', corridor: 'v1', lane: 'A', delay: '-9s', duration: '20s', scale: 0.95 },
  { kind: 'truck', corridor: 'v1', lane: 'B', delay: '-1s', duration: '26s', scale: 1.08 },
  { kind: 'moto', corridor: 'v2', lane: 'A', delay: '-12s', duration: '17s', scale: 0.88 },
  { kind: 'car', corridor: 'v2', lane: 'B', delay: '-5s', duration: '23s', scale: 0.98 },
]

function VehicleMark({ kind }: { kind: FleetKind }) {
  // Clean top-down bodies — no wheel dots
  if (kind === 'moto') {
    return (
      <g>
        <ellipse cx="0" cy="0" rx="15" ry="5.5" fill="white" />
        <rect x="-4" y="-3" width="8" height="6" rx="1.5" fill="rgba(255,255,255,0.55)" />
        <circle cx="-11" cy="0" r="2.2" fill="rgba(255,247,237,0.9)" />
        <circle cx="11" cy="0" r="2.2" fill="rgba(255,247,237,0.9)" />
      </g>
    )
  }
  if (kind === 'truck') {
    return (
      <g>
        <rect x="-30" y="-8" width="38" height="16" rx="2.5" fill="white" />
        <rect x="8" y="-6.5" width="18" height="13" rx="2" fill="white" />
        <rect x="11" y="-3.5" width="10" height="7" rx="1" fill="rgba(249,115,22,0.35)" />
        <rect x="-24" y="-5" width="22" height="10" rx="1" fill="rgba(255,255,255,0.35)" />
      </g>
    )
  }
  return (
    <g>
      <rect x="-22" y="-7" width="44" height="14" rx="6" fill="white" />
      <rect x="-11" y="-4" width="22" height="8" rx="2" fill="rgba(249,115,22,0.28)" />
      <rect x="-18" y="-5.5" width="7" height="5" rx="1" fill="rgba(255,255,255,0.45)" />
      <rect x="11" y="-5.5" width="7" height="5" rx="1" fill="rgba(255,255,255,0.45)" />
    </g>
  )
}

function lanePathId(corridor: CorridorKey, lane: 'A' | 'B') {
  return `cta-${corridor}-${lane}`
}

function StraightRoadMap() {
  return (
    <svg
      className="absolute inset-0 h-full w-full cta-road-map"
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        {/* Horizontal: A left→right (upper lane), B right→left (lower lane) */}
        {(['h1', 'h2', 'h3'] as const).map((key) => {
          const { y, laneGap } = CORRIDORS[key]
          const yA = y - laneGap
          const yB = y + laneGap
          return (
            <g key={key}>
              <path id={lanePathId(key, 'A')} d={`M-120 ${yA} H1320`} />
              <path id={lanePathId(key, 'B')} d={`M1320 ${yB} H-120`} />
            </g>
          )
        })}
        {/* Vertical: A top→bottom (left lane), B bottom→top (right lane) */}
        {(['v1', 'v2'] as const).map((key) => {
          const { x, laneGap } = CORRIDORS[key]
          const xA = x - laneGap
          const xB = x + laneGap
          return (
            <g key={key}>
              <path id={lanePathId(key, 'A')} d={`M${xA} -100 V700`} />
              <path id={lanePathId(key, 'B')} d={`M${xB} 700 V-100`} />
            </g>
          )
        })}
      </defs>

      {/* Horizontal dual carriageways */}
      {(['h1', 'h2', 'h3'] as const).map((key) => {
        const { y, width } = CORRIDORS[key]
        return (
          <g key={`road-${key}`}>
            <line
              x1="-120"
              y1={y}
              x2="1320"
              y2={y}
              stroke="rgba(15,23,42,0.32)"
              strokeWidth={width}
              strokeLinecap="butt"
            />
            {/* Center divider */}
            <line
              x1="-120"
              y1={y}
              x2="1320"
              y2={y}
              stroke="rgba(251,146,60,0.55)"
              strokeWidth="2"
              strokeDasharray="10 14"
            />
            {/* Outer edge lines */}
            <line
              x1="-120"
              y1={y - width / 2 + 3}
              x2="1320"
              y2={y - width / 2 + 3}
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.5"
            />
            <line
              x1="-120"
              y1={y + width / 2 - 3}
              x2="1320"
              y2={y + width / 2 - 3}
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.5"
            />
          </g>
        )
      })}

      {/* Vertical dual carriageways */}
      {(['v1', 'v2'] as const).map((key) => {
        const { x, width } = CORRIDORS[key]
        return (
          <g key={`road-${key}`}>
            <line
              x1={x}
              y1="-100"
              x2={x}
              y2="700"
              stroke="rgba(15,23,42,0.28)"
              strokeWidth={width}
              strokeLinecap="butt"
            />
            <line
              x1={x}
              y1="-100"
              x2={x}
              y2="700"
              stroke="rgba(251,146,60,0.5)"
              strokeWidth="2"
              strokeDasharray="10 14"
            />
            <line
              x1={x - width / 2 + 3}
              y1="-100"
              x2={x - width / 2 + 3}
              y2="700"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.5"
            />
            <line
              x1={x + width / 2 - 3}
              y1="-100"
              x2={x + width / 2 - 3}
              y2="700"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.5"
            />
          </g>
        )
      })}

      {FLEET.map((v, i) => (
        <g key={`${v.corridor}-${v.lane}-${i}`} className="cta-fleet-on-road" opacity="0.9">
          <animateMotion
            dur={v.duration}
            begin={v.delay}
            repeatCount="indefinite"
            rotate="auto"
          >
            <mpath href={`#${lanePathId(v.corridor, v.lane)}`} />
          </animateMotion>
          <g transform={`scale(${v.scale})`}>
            <VehicleMark kind={v.kind} />
          </g>
        </g>
      ))}
    </svg>
  )
}

export default function CtaSection() {
  const t = useTranslations('cta')

  return (
    <section className="section-padding relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-orange-400">
      <div className="absolute inset-0">
        <StraightRoadMap />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-brand-700/30 via-transparent to-brand-500/10" />

      <div className="container-main relative z-10">
        <div className="max-w-2xl mx-auto text-center rounded-2xl border border-surface/50 bg-surface/95 p-10 sm:p-14 shadow-glow backdrop-blur-sm">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight mb-4">
            {t('title')}
          </h2>
          <p className="text-stone-500 leading-relaxed mb-8">{t('description')}</p>
          <ButtonLink href="/start" className="text-base px-8 py-3.5">
            {t('button')}
            <ArrowRight size={18} />
          </ButtonLink>
        </div>
      </div>
    </section>
  )
}
