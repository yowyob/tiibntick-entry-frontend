import clsx from 'clsx'

/** Marque : un « tick » dans un carré arrondi + le nom. Dessinée à la main, une seule couleur d'accent. */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="rgb(var(--adm-ink))" />
      <path d="M9.5 16.8 14 21.2 22.6 11.4" stroke="rgb(var(--adm-accent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function Brand({ className, tag }: { className?: string; tag?: string }) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <BrandMark />
      <div className="leading-none">
        <p className="text-[15px] font-semibold tracking-[-0.01em] text-adm-ink">
          TiiBn<span className="text-adm-accent">Tick</span>
        </p>
        {tag && <p className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.16em] text-adm-faint">{tag}</p>}
      </div>
    </div>
  )
}
