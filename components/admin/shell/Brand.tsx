import clsx from 'clsx'

/**
 * Marque TiiBnTick : le logo officiel (fond transparent, lisible en clair comme en sombre) à côté du nom.
 * L'image est décorative (le nom écrit à côté la décrit) ; la hauteur suit `size`.
 */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- petite image statique, déjà aux bonnes dimensions
    <img
      src={size > 40 ? '/brand/tiibntick-logo-128h.png' : '/brand/tiibntick-logo-64h.png'}
      alt=""
      aria-hidden
      height={size}
      width={Math.round(size * 1.228)}
      style={{ height: size, width: 'auto' }}
      className={className}
      draggable={false}
    />
  )
}

export default function Brand({ className, tag }: { className?: string; tag?: string }) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <BrandMark size={30} />
      <div className="leading-none">
        <p className="text-[15px] font-semibold tracking-[-0.01em] text-adm-ink">
          TiiBn<span className="text-adm-accent">Tick</span>
        </p>
        {tag && <p className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.16em] text-adm-faint">{tag}</p>}
      </div>
    </div>
  )
}
