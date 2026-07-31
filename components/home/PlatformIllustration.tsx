'use client'

import type { PlatformSlug } from '@/lib/platforms'

type C = { main: string; soft: string; deep: string; glow: string; ink: string }

const PALETTE: Record<PlatformSlug, C> = {
  link: { main: '#0ea5e9', soft: '#e0f2fe', deep: '#0369a1', glow: '#7dd3fc', ink: '#0c4a6e' },
  go: { main: '#10b981', soft: '#d1fae5', deep: '#047857', glow: '#6ee7b7', ink: '#064e3b' },
  agency: { main: '#f97316', soft: '#ffedd5', deep: '#c2410c', glow: '#fdba74', ink: '#7c2d12' },
  point: { main: '#ef4444', soft: '#fee2e2', deep: '#b91c1c', glow: '#fca5a5', ink: '#7f1d1d' },
  freelancer: { main: '#8b5cf6', soft: '#ede9fe', deep: '#6d28d9', glow: '#c4b5fd', ink: '#4c1d95' },
  market: { main: '#f59e0b', soft: '#fef3c7', deep: '#b45309', glow: '#fcd34d', ink: '#78350f' },
}

function Sky({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <>
      <defs>
        <linearGradient id={`sky-${slug}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.soft} />
          <stop offset="55%" stopColor="#fffefb" />
          <stop offset="100%" stopColor={c.soft} />
        </linearGradient>
        <linearGradient id={`ground-${slug}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.main} stopOpacity="0.18" />
          <stop offset="100%" stopColor={c.main} stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <rect width="420" height="300" fill={`url(#sky-${slug})`} />
      {/* soft sun / glow */}
      <circle cx="350" cy="48" r="42" fill={c.glow} opacity="0.55" />
      <circle cx="350" cy="48" r="22" fill="#fff" opacity="0.65" />
      {/* ground */}
      <path d="M0 230 H420 V300 H0 Z" fill={`url(#ground-${slug})`} />
      <path d="M0 230 Q105 218 210 230 T420 230" fill="none" stroke={c.main} strokeOpacity="0.2" strokeWidth="3" />
    </>
  )
}

/** Detailed truck — side view */
function Truck({ x, y, scale = 1, c }: { x: number; y: number; scale?: number; c: C }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="78" cy="58" rx="72" ry="8" fill={c.ink} opacity="0.12" />
      {/* cargo */}
      <rect x="8" y="8" width="92" height="42" rx="4" fill={c.main} />
      <rect x="8" y="8" width="92" height="10" rx="4" fill={c.deep} />
      <path d="M18 22h72M18 32h72M18 42h50" stroke="white" strokeOpacity="0.35" strokeWidth="2" />
      {/* cabin */}
      <path d="M100 18 h28 l14 22 v10 H100 Z" fill={c.deep} />
      <path d="M108 24 h18 l8 14 H108 Z" fill={c.glow} opacity="0.9" />
      <rect x="128" y="40" width="10" height="6" rx="1" fill={c.ink} opacity="0.35" />
      {/* wheels */}
      <circle cx="32" cy="54" r="12" fill={c.ink} />
      <circle cx="32" cy="54" r="5" fill="#e7e5e4" />
      <circle cx="78" cy="54" r="12" fill={c.ink} />
      <circle cx="78" cy="54" r="5" fill="#e7e5e4" />
      <circle cx="122" cy="54" r="12" fill={c.ink} />
      <circle cx="122" cy="54" r="5" fill="#e7e5e4" />
    </g>
  )
}

/** City building block */
function Building({
  x,
  y,
  w,
  h,
  c,
  windows = 3,
}: {
  x: number
  y: number
  w: number
  h: number
  c: C
  windows?: number
}) {
  const rows = Math.max(2, Math.floor(h / 28))
  const cols = windows
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill="#fff" stroke={c.ink} strokeOpacity="0.08" />
      <rect x={x} y={y} width={w} height={8} fill={c.main} opacity="0.85" />
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((_, col) => {
          const wx = x + 10 + col * ((w - 16) / cols)
          const wy = y + 12 + r * 24
          return (
            <rect
              key={`${r}-${col}`}
              x={wx}
              y={wy}
              width={Math.min(14, (w - 20) / cols - 4)}
              height={12}
              rx="2"
              fill={c.glow}
              opacity={0.55 + ((r + col) % 3) * 0.12}
            />
          )
        }),
      )}
      <rect x={x + w / 2 - 8} y={y + h - 28} width={16} height={28} rx="2" fill={c.deep} />
    </g>
  )
}

/** Small house */
function House({ x, y, scale = 1, c }: { x: number; y: number; scale?: number; c: C }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M8 48 V78 H72 V48" fill="#fff" />
      <path d="M4 50 L40 14 L76 50 Z" fill={c.main} />
      <path d="M4 50 L40 14 L76 50" fill="none" stroke={c.deep} strokeWidth="2" />
      <rect x="34" y="54" width="16" height="24" rx="2" fill={c.deep} />
      <rect x="16" y="54" width="12" height="12" rx="2" fill={c.glow} />
      <rect x="54" y="54" width="12" height="12" rx="2" fill={c.glow} />
      <rect x="56" y="8" width="10" height="22" rx="2" fill={c.deep} />
    </g>
  )
}

/** Courier on bicycle */
function BikeCourier({ x, y, scale = 1, c }: { x: number; y: number; scale?: number; c: C }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="56" cy="92" rx="48" ry="6" fill={c.ink} opacity="0.1" />
      {/* wheels */}
      <circle cx="22" cy="78" r="16" fill="none" stroke={c.ink} strokeWidth="4" />
      <circle cx="22" cy="78" r="4" fill={c.main} />
      <circle cx="90" cy="78" r="16" fill="none" stroke={c.ink} strokeWidth="4" />
      <circle cx="90" cy="78" r="4" fill={c.main} />
      {/* frame */}
      <path
        d="M22 78 L48 42 H72 L90 78 M48 42 L58 22 M72 42 L58 22 M48 42 L58 58 L72 42"
        fill="none"
        stroke={c.main}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* rider */}
      <circle cx="58" cy="12" r="9" fill={c.deep} />
      <path d="M52 22c0 0 2 18 6 28 4-8 8-20 8-28" fill={c.main} />
      <path d="M50 34 L40 52 M68 34 L78 48" stroke={c.ink} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M58 48 L48 72 M58 48 L70 72" stroke={c.ink} strokeWidth="3.5" strokeLinecap="round" />
      {/* bag */}
      <rect x="66" y="28" width="22" height="16" rx="3" fill={c.deep} />
      <path d="M70 28v-6h10v6" fill="none" stroke={c.ink} strokeWidth="2" />
    </g>
  )
}

/** Courier on moto */
function MotoCourier({ x, y, scale = 1, c }: { x: number; y: number; scale?: number; c: C }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="70" cy="88" rx="58" ry="7" fill={c.ink} opacity="0.12" />
      <circle cx="28" cy="74" r="16" fill="none" stroke={c.ink} strokeWidth="5" />
      <circle cx="28" cy="74" r="5" fill={c.glow} />
      <circle cx="108" cy="74" r="16" fill="none" stroke={c.ink} strokeWidth="5" />
      <circle cx="108" cy="74" r="5" fill={c.glow} />
      {/* body */}
      <path
        d="M36 68 C48 48, 70 42, 92 52 L108 68"
        fill="none"
        stroke={c.main}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path d="M52 58 H88" stroke={c.deep} strokeWidth="6" strokeLinecap="round" />
      {/* box */}
      <rect x="58" y="34" width="34" height="24" rx="4" fill={c.deep} />
      <path d="M58 44h34" stroke="white" strokeOpacity="0.35" strokeWidth="2" />
      {/* rider */}
      <circle cx="72" cy="22" r="10" fill={c.ink} />
      <path d="M64 32 c4 16 8 22 12 28 6-10 10-20 12-28" fill={c.main} />
      <path d="M68 48 L52 66 M82 48 L96 64" stroke={c.ink} strokeWidth="3.5" strokeLinecap="round" />
      {/* helmet visor */}
      <path d="M66 20 h14" stroke={c.glow} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  )
}

function SceneLink({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <g>
      <Sky slug={slug} c={c} />
      <House x={36} y={128} scale={1.15} c={c} />
      <House x={128} y={142} scale={0.85} c={c} />
      {/* parcel path */}
      <path
        d="M210 170 C250 140, 290 200, 340 160"
        fill="none"
        stroke={c.deep}
        strokeWidth="3"
        strokeDasharray="8 8"
        opacity="0.45"
      />
      {/* floating parcel */}
      <g transform="translate(300 118)">
        <rect x="0" y="12" width="48" height="38" rx="5" fill={c.main} />
        <rect x="0" y="12" width="48" height="10" rx="5" fill={c.deep} />
        <path d="M0 28h48M24 12v38" stroke="white" strokeOpacity="0.5" strokeWidth="2" />
        <rect x="14" y="0" width="20" height="14" rx="3" fill={c.glow} />
      </g>
      <Truck x={200} y={188} scale={0.85} c={c} />
    </g>
  )
}

function SceneGo({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <g>
      <Sky slug={slug} c={c} />
      {/* shop house */}
      <g transform="translate(48 110)">
        <rect x="10" y="40" width="130" height="90" fill="#fff" />
        <path d="M0 42 L75 0 L150 42 Z" fill={c.main} />
        <rect x="55" y="78" width="36" height="52" rx="3" fill={c.deep} />
        <rect x="22" y="70" width="26" height="26" rx="3" fill={c.glow} />
        <rect x="100" y="70" width="26" height="26" rx="3" fill={c.glow} />
        <rect x="18" y="42" width="114" height="16" fill={c.deep} />
        {/* awning stripes */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={18 + i * 19} y={42} width={10} height={16} fill={i % 2 ? c.glow : 'transparent'} opacity="0.5" />
        ))}
      </g>
      <MotoCourier x={230} y={148} scale={1.05} c={c} />
    </g>
  )
}

function SceneAgency({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <g>
      <Sky slug={slug} c={c} />
      <Building x={36} y={70} w={70} h={160} c={c} windows={2} />
      <Building x={116} y={100} w={78} h={130} c={c} windows={3} />
      <Building x={204} y={86} w={64} h={144} c={c} windows={2} />
      <Truck x={250} y={188} scale={1.05} c={c} />
      <Truck x={40} y={210} scale={0.55} c={c} />
    </g>
  )
}

function ScenePoint({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <g>
      <Sky slug={slug} c={c} />
      <House x={48} y={118} scale={1.35} c={c} />
      {/* map pin landmark */}
      <g transform="translate(210 70)">
        <path
          d="M50 8c-26 0-48 20-48 48 0 40 48 84 48 84s48-44 48-84c0-28-22-48-48-48z"
          fill={c.main}
        />
        <circle cx="50" cy="54" r="18" fill="#fff" />
        <circle cx="50" cy="54" r="8" fill={c.deep} />
        <ellipse cx="50" cy="150" rx="28" ry="7" fill={c.ink} opacity="0.12" />
      </g>
      <BikeCourier x={280} y={168} scale={0.75} c={c} />
    </g>
  )
}

function SceneFreelancer({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <g>
      <Sky slug={slug} c={c} />
      <House x={28} y={140} scale={0.9} c={c} />
      <Building x={118} y={100} w={58} h={130} c={c} windows={2} />
      <MotoCourier x={200} y={130} scale={1.25} c={c} />
      <BikeCourier x={40} y={188} scale={0.7} c={c} />
    </g>
  )
}

function SceneMarket({ slug, c }: { slug: PlatformSlug; c: C }) {
  return (
    <g>
      <Sky slug={slug} c={c} />

      {/* Discovery map panel */}
      <g transform="translate(36 48)">
        <rect x="0" y="0" width="220" height="200" rx="20" fill="#fff" />
        <rect x="0" y="0" width="220" height="200" rx="20" fill="none" stroke={c.main} strokeOpacity="0.15" strokeWidth="2" />
        {/* soft map grid */}
        <path
          d="M20 50h180M20 90h180M20 130h180M20 170h140 M55 30v150M110 30v150M165 30v150"
          stroke={c.soft}
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.9"
        />
        {/* search bar */}
        <rect x="18" y="16" width="184" height="28" rx="14" fill={c.soft} />
        <circle cx="34" cy="30" r="7" fill="none" stroke={c.deep} strokeWidth="2.5" />
        <path d="M39 35l6 6" stroke={c.deep} strokeWidth="2.5" strokeLinecap="round" />
        <rect x="50" y="26" width="90" height="8" rx="4" fill={c.main} opacity="0.25" />

        {/* result pin — agence */}
        <g transform="translate(48 70)">
          <circle cx="18" cy="18" r="18" fill={c.main} opacity="0.15" />
          <rect x="8" y="8" width="20" height="24" rx="3" fill={c.main} />
          <rect x="12" y="12" width="5" height="5" rx="1" fill="#fff" opacity="0.8" />
          <rect x="19" y="12" width="5" height="5" rx="1" fill="#fff" opacity="0.8" />
          <rect x="14" y="24" width="8" height="8" rx="1" fill={c.deep} />
        </g>
        {/* result pin — point relais */}
        <g transform="translate(118 108)">
          <path
            d="M18 0c-10 0-18 8-18 18 0 14 18 30 18 30s18-16 18-30c0-10-8-18-18-18z"
            fill={c.deep}
          />
          <circle cx="18" cy="17" r="6" fill="#fff" />
        </g>
        {/* result pin — livreur */}
        <g transform="translate(155 62)">
          <circle cx="22" cy="22" r="20" fill={c.glow} />
          <circle cx="12" cy="28" r="7" fill="none" stroke={c.ink} strokeWidth="2.5" />
          <circle cx="32" cy="28" r="7" fill="none" stroke={c.ink} strokeWidth="2.5" />
          <path d="M12 28 L20 16 H28 L32 28" fill="none" stroke={c.deep} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="10" r="4" fill={c.deep} />
        </g>
      </g>

      {/* Discovery result cards — agence / point / livreur */}
      <g transform="translate(278 58)">
        <rect x="0" y="0" width="118" height="52" rx="12" fill="#fff" />
        <rect x="0" y="0" width="118" height="52" rx="12" fill="none" stroke={c.main} strokeOpacity="0.2" />
        <rect x="10" y="10" width="28" height="32" rx="4" fill={c.main} />
        <rect x="16" y="14" width="6" height="6" rx="1" fill="#fff" opacity="0.85" />
        <rect x="26" y="14" width="6" height="6" rx="1" fill="#fff" opacity="0.85" />
        <rect x="20" y="30" width="8" height="12" rx="1" fill={c.deep} />
        <rect x="48" y="14" width="56" height="8" rx="4" fill={c.main} opacity="0.3" />
        <rect x="48" y="28" width="40" height="6" rx="3" fill={c.soft} />
      </g>

      <g transform="translate(278 122)">
        <rect x="0" y="0" width="118" height="52" rx="12" fill="#fff" />
        <rect x="0" y="0" width="118" height="52" rx="12" fill="none" stroke={c.deep} strokeOpacity="0.2" />
        <path
          d="M24 8c-8 0-14 6-14 14 0 12 14 24 14 24s14-12 14-24c0-8-6-14-14-14z"
          fill={c.deep}
        />
        <circle cx="24" cy="21" r="5" fill="#fff" />
        <rect x="48" y="14" width="56" height="8" rx="4" fill={c.deep} opacity="0.3" />
        <rect x="48" y="28" width="40" height="6" rx="3" fill={c.soft} />
      </g>

      <g transform="translate(278 186)">
        <rect x="0" y="0" width="118" height="52" rx="12" fill="#fff" />
        <rect x="0" y="0" width="118" height="52" rx="12" fill="none" stroke={c.glow} strokeOpacity="0.5" />
        <circle cx="24" cy="26" r="16" fill={c.glow} />
        <circle cx="16" cy="32" r="5" fill="none" stroke={c.ink} strokeWidth="2" />
        <circle cx="32" cy="32" r="5" fill="none" stroke={c.ink} strokeWidth="2" />
        <path d="M16 32 L22 22 H28 L32 32" fill="none" stroke={c.deep} strokeWidth="2" strokeLinecap="round" />
        <rect x="48" y="14" width="56" height="8" rx="4" fill={c.main} opacity="0.3" />
        <rect x="48" y="28" width="40" height="6" rx="3" fill={c.soft} />
      </g>

      {/* radar rings — discovery feel */}
      <circle cx="146" cy="160" r="36" fill="none" stroke={c.main} strokeOpacity="0.2" strokeWidth="2" />
      <circle cx="146" cy="160" r="56" fill="none" stroke={c.main} strokeOpacity="0.12" strokeWidth="2" />
    </g>
  )
}

const SCENES: Record<PlatformSlug, (p: { slug: PlatformSlug; c: C }) => React.JSX.Element> = {
  link: SceneLink,
  go: SceneGo,
  agency: SceneAgency,
  point: ScenePoint,
  freelancer: SceneFreelancer,
  market: SceneMarket,
}

export default function PlatformIllustration({
  slug,
  className = '',
}: {
  slug: PlatformSlug
  className?: string
  priority?: boolean
}) {
  const c = PALETTE[slug]
  const Scene = SCENES[slug]

  return (
    <div className={`relative h-full w-full overflow-hidden rounded-3xl ring-1 ring-stone-200/80 ${className}`}>
      <svg
        viewBox="0 0 420 300"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-hidden
      >
        <Scene slug={slug} c={c} />
      </svg>
    </div>
  )
}
