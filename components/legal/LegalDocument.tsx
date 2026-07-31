import { ArrowLeft } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import type { LegalDoc } from '@/content/legal'

type Props = {
  doc: LegalDoc
  backLabel: string
  tocLabel: string
  metaLabels: {
    version: string
    effectiveDate: string
    status: string
    code: string
    publisher: string
  }
}

export default function LegalDocument({ doc, backLabel, tocLabel, metaLabels }: Props) {
  return (
    <section className="section-padding pt-28 pb-20 min-h-screen bg-hero-gradient">
      <div className="container-main max-w-4xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-stone-500 hover:text-brand-600 text-sm mb-8 transition-colors"
        >
          <ArrowLeft size={14} />
          {backLabel}
        </Link>

        <header className="mb-10">
          <p className="text-brand-600 text-sm font-semibold uppercase tracking-wider mb-3">
            TiiBnTick · Yowyob
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight mb-4">
            {doc.title}
          </h1>
          <p className="text-stone-500 leading-relaxed text-lg">{doc.subtitle}</p>

          <dl className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 glass-card p-5 sm:p-6">
            <MetaItem label={metaLabels.version} value={doc.version} />
            <MetaItem label={metaLabels.effectiveDate} value={doc.effectiveDate} />
            <MetaItem label={metaLabels.status} value={doc.status} />
            <MetaItem label={metaLabels.code} value={doc.code} />
            <MetaItem label={metaLabels.publisher} value={doc.publisher} className="sm:col-span-2" />
          </dl>
        </header>

        <div className="glass-card p-6 sm:p-8 mb-10 space-y-4">
          {doc.intro.map((paragraph, index) => (
            <p key={index} className="text-stone-600 leading-relaxed text-[15px]">
              {paragraph}
            </p>
          ))}
        </div>

        <nav aria-label={tocLabel} className="glass-card p-6 sm:p-8 mb-10">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-900 mb-4">
            {tocLabel}
          </h2>
          <ol className="space-y-2 columns-1 sm:columns-2 gap-8">
            {doc.sections.map((section, index) => (
              <li key={section.id} className="break-inside-avoid">
                <a
                  href={`#${section.id}`}
                  className="text-sm text-stone-500 hover:text-brand-600 transition-colors inline-flex gap-2"
                >
                  <span className="text-brand-500 font-medium tabular-nums shrink-0">
                    {index + 1}.
                  </span>
                  <span>{section.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-8">
          {doc.sections.map((section, index) => (
            <article
              key={section.id}
              id={section.id}
              className="glass-card p-6 sm:p-8 scroll-mt-28"
            >
              <h2 className="text-xl font-bold text-stone-900 mb-4 flex gap-3">
                <span className="text-brand-500 font-extrabold tabular-nums shrink-0">
                  {index + 1}.
                </span>
                <span>{section.title}</span>
              </h2>
              <div className="space-y-3 pl-0 sm:pl-8">
                {section.paragraphs.map((paragraph, pIndex) => (
                  <p key={pIndex} className="text-stone-600 leading-relaxed text-[15px]">
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function MetaItem({
  label,
  value,
  className = '',
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div className={className}>
      <dt className="text-xs uppercase tracking-wider text-stone-400 font-medium mb-0.5">{label}</dt>
      <dd className="text-sm text-stone-800 font-medium">{value}</dd>
    </div>
  )
}
