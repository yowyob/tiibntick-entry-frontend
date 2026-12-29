'use client'

import { ArrowRight, Fingerprint, Loader2, ScrollText, ShieldCheck } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Link } from '@/i18n/navigation'
import { track } from '@/lib/admin/client/activity'
import Brand from '@/components/admin/shell/Brand'
import Button, { buttonClass } from '@/components/admin/ui/Button'
import { Input } from '@/components/admin/ui/Field'
import { Notice } from '@/components/admin/ui/Layout'
import SanctionNotice from '@/components/admin/account/SanctionNotice'
import SupportMessageDialog from '@/components/admin/account/SupportMessageDialog'
import { accountRefusalFromFields, isAccountCode, type AccountRefusal } from '@/lib/admin/refusal'

type Step = 'credentials' | 'context' | 'mfa'
type Ctx = { contextId: string; organizationId?: string; label: string; kind?: string; tenantId?: string }

async function call(path: string, body: unknown) {
  const res = await track(
    () =>
      fetch(`/api/admin/auth/${path}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    true,
  )
  const json = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, json }
}

/** Motif de lignes de trajet, très discret, pour le panneau de droite. */
function RoutesMotif() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden>
      <g stroke="rgb(255 255 255 / 0.07)" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={i} cx="470" cy="660" r={70 + i * 62} />
        ))}
      </g>
      <path d="M-20 180 C 140 200, 200 120, 330 150 S 520 260, 640 210" stroke="rgb(255 255 255 / 0.10)" strokeWidth="1" strokeDasharray="2 7" />
      <path d="M-20 300 C 120 330, 240 250, 360 300 S 540 400, 640 360" stroke="rgb(255 255 255 / 0.06)" strokeWidth="1" strokeDasharray="2 7" />
      <circle cx="330" cy="150" r="3.5" fill="rgb(var(--adm-accent))" />
      <circle cx="330" cy="150" r="9" stroke="rgb(var(--adm-accent) / 0.35)" />
    </svg>
  )
}

export default function LoginView({ sso = false, stale = false }: { sso?: boolean; stale?: boolean }) {
  const t = useTranslations('admin.login')
  const ta = useTranslations('admin.account')
  const locale = useLocale()
  const [step, setStep] = useState<Step>('credentials')
  const [principal, setPrincipal] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [selection, setSelection] = useState<{ token: string; contexts: Ctx[] }>()
  const [mfa, setMfa] = useState<{ token: string; channel?: string; preview?: string | null }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [idleOut, setIdleOut] = useState(false)
  const [ssoError, setSsoError] = useState<string>()
  const [leaving, setLeaving] = useState(false)
  // Compte suspendu ou banni : le Core refuse la connexion ; le motif est dit et le message au support reste possible.
  const [refusal, setRefusal] = useState<AccountRefusal>()
  const [supportOpen, setSupportOpen] = useState(false)
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    setIdleOut(query.get('reason') === 'idle')
    const err = query.get('error') ?? undefined
    setSsoError(err)
    if (isAccountCode(err)) {
      // Le motif vient du laissez-passer posé au retour du portail ; sans lui, le code seul suffit à dire « suspendu » ou « banni ».
      const fallback = accountRefusalFromFields({ code: err })
      setRefusal(fallback ?? undefined)
      fetch('/api/admin/auth/refusal', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((f) => { const r = f && accountRefusalFromFields(f); if (r) setRefusal(r) })
        .catch(() => undefined)
    }
    // Retour arrière depuis le portail (cache du navigateur) : le bouton doit redevenir actif.
    const restore = () => setLeaving(false)
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  // Après une inactivité, une session expirée ou un refus, le portail redemande le mot de passe (ou un autre compte).
  const forcePrompt = stale || idleOut || ssoError === 'NOT_PLATFORM_ADMIN' || isAccountCode(ssoError)
  const ssoHref = `/api/admin/auth/sso/start?locale=${locale}${forcePrompt ? '&prompt=login' : ''}`
  const ssoMessage = ssoError && sso && !isAccountCode(ssoError) ? (t.has(`errors.${ssoError}`) ? t(`errors.${ssoError}`) : t('errors.sso_failed')) : undefined

  function explain(json: any, fallback: string): string {
    const known = json?.code && t.has(`errors.${json.code}`) ? t(`errors.${json.code}`) : undefined
    return known ?? json?.message ?? fallback
  }

  function handle(res: { ok: boolean; status?: number; json: any }, onFail?: () => void) {
    if (!res.ok) {
      const refused = res.status === 403 ? accountRefusalFromFields(res.json ?? {}) : null
      if (refused) {
        setRefusal(refused)
        setStep('credentials')
        setPassword('')
        setCode('')
        onFail?.()
        return
      }
      setError(explain(res.json, t('errors.generic')))
      onFail?.()
      return
    }
    const j = res.json
    if (j.step === 'done') {
      window.location.assign(`/${locale}/admin`)
      return
    }
    if (j.step === 'context') {
      setSelection({ token: j.selectionToken, contexts: j.contexts })
      setStep('context')
    } else if (j.step === 'mfa') {
      setMfa({ token: j.mfaToken, channel: j.channel, preview: j.codePreview })
      setCode('')
      setStep('mfa')
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(undefined)
    setRefusal(undefined)
    try {
      if (step === 'credentials') handle(await call('login', { principal, password }))
      else if (step === 'mfa' && mfa) handle(await call('mfa', { mfaToken: mfa.token, code }))
    } catch {
      setError(t('errors.network'))
    } finally {
      setBusy(false)
    }
  }

  async function choose(c: Ctx) {
    if (!selection || busy) return
    setBusy(true)
    setError(undefined)
    try {
      handle(await call('select-context', { selectionToken: selection.token, contextId: c.contextId, organizationId: c.organizationId }))
    } catch {
      setError(t('errors.network'))
    } finally {
      setBusy(false)
    }
  }

  function back() {
    setStep('credentials')
    setPassword('')
    setCode('')
    setError(undefined)
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-20">
        <div className="flex items-center justify-between">
          <Brand tag={t('tag')} />
          <Link href="/login" className="text-[13px] text-adm-faint transition-colors hover:text-adm-ink">← {t('back')}</Link>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <p className="adm-rise text-[11.5px] font-medium uppercase tracking-[0.16em] text-adm-accent">{t('eyebrow')}</p>
          <h1 className="adm-rise mt-3 font-adm-serif text-[44px] leading-[1.02] tracking-[-0.015em] text-adm-ink" style={{ ['--i' as string]: 1 }}>
            {step === 'mfa' ? t('mfaTitle') : step === 'context' ? t('contextTitle') : t('title')}
          </h1>
          <p className="adm-rise mt-4 text-[14.5px] leading-relaxed text-adm-mute" style={{ ['--i' as string]: 2 }}>
            {step === 'mfa' ? t('mfaText', { channel: mfa?.channel === 'EMAIL' || !mfa?.channel ? t('channelEmail') : mfa.channel }) : step === 'context' ? t('contextText') : sso ? t('sso.subtitle') : t('subtitle')}
          </p>

          {idleOut && !error && (
            <div className="adm-pop mt-6">
              <Notice tone="info">{t('idleOut')}</Notice>
            </div>
          )}

          {refusal && (
            <div className="adm-pop mt-6">
              <SanctionNotice
                status={refusal.status}
                reason={refusal.reason}
                until={refusal.until}
                action={<Button size="sm" onClick={() => setSupportOpen(true)}>{ta('support.open')}</Button>}
              />
            </div>
          )}
          <SupportMessageDialog open={supportOpen} onClose={() => setSupportOpen(false)} />

          {(error ?? ssoMessage) && (
            <div className="adm-pop mt-6">
              <Notice tone="bad">{error ?? ssoMessage}</Notice>
            </div>
          )}

          {sso ? (
            <div className="adm-rise mt-7 space-y-4" style={{ ['--i' as string]: 3 }}>
              {/* Lien ordinaire : la route de départ est une route serveur qui redirige vers un autre site. */}
              <a href={ssoHref} onClick={() => setLeaving(true)} aria-busy={leaving} className={buttonClass('primary', 'md', `h-11 w-full ${leaving ? 'pointer-events-none opacity-70' : ''}`)}>
                {leaving && <Loader2 size={15} className="animate-spin" aria-hidden />}
                {leaving ? t('sso.redirecting') : t('sso.button')}
                {!leaving && <ArrowRight size={15} />}
              </a>
              {!forcePrompt && (
                <a href={`${ssoHref}&prompt=login`} className="block w-full text-center text-[13px] text-adm-faint hover:text-adm-ink">{t('sso.otherAccount')}</a>
              )}
              <p className="text-[12.5px] leading-relaxed text-adm-faint">{t('sso.spaceHint')}</p>
            </div>
          ) : step === 'context' ? (
            <ul className="mt-7 divide-y divide-adm-hair overflow-hidden rounded-xl border border-adm-line bg-adm-panel">
              {selection?.contexts.map((c) => (
                <li key={c.contextId}>
                  <button type="button" disabled={busy} onClick={() => choose(c)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-adm-sunken/60 disabled:opacity-50">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium text-adm-ink">{c.label}</span>
                      {c.kind && <span className="block text-[12px] text-adm-faint">{c.kind}</span>}
                      {c.tenantId && <span className="block font-adm-mono text-[11.5px] text-adm-faint/80" title={c.tenantId}>{c.tenantId.slice(0, 8)}...</span>}
                    </span>
                    <ArrowRight size={15} className="shrink-0 text-adm-faint" />
                  </button>
                </li>
              ))}
              <li className="px-4 py-2.5"><button type="button" onClick={back} className="text-[12.5px] text-adm-faint hover:text-adm-ink">← {t('changeAccount')}</button></li>
            </ul>
          ) : (
            <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
              {step === 'credentials' ? (
                <>
                  <Input label={t('email')} type="email" autoComplete="username" autoFocus required value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="nom@exemple.com" />
                  <Input label={t('password')} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                </>
              ) : (
                <>
                  <Input
                    autoFocus
                    label={t('code')}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    maxLength={10}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                    mono
                    className="h-12 text-center text-[22px] tracking-[0.5em]"
                  />
                  {mfa?.preview && <p className="text-[12.5px] text-adm-faint">{t('devCode', { code: mfa.preview })}</p>}
                </>
              )}
              <Button type="submit" variant="primary" loading={busy} disabled={step === 'credentials' ? !principal || !password : code.length < 4} className="h-11 w-full">
                {step === 'mfa' ? t('verify') : t('signIn')}
                {!busy && <ArrowRight size={15} />}
              </Button>
              {step === 'mfa' && (
                <button type="button" onClick={back} className="block w-full text-center text-[13px] text-adm-faint hover:text-adm-ink">← {t('changeAccount')}</button>
              )}
            </form>
          )}

          <p className="mt-10 text-[12.5px] leading-relaxed text-adm-faint">{t('restricted')}</p>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden bg-[rgb(20_19_15)] dark:bg-[rgb(27_25_21)] dark:border-l dark:border-adm-line lg:flex lg:flex-col lg:justify-between lg:p-16">
        <RoutesMotif />
        <p className="relative font-adm-serif text-[19px] italic text-white/50">TiiBnTick — {t('tag')}</p>
        <div className="relative max-w-md">
          <h2 className="font-adm-serif text-[40px] leading-[1.08] tracking-[-0.01em] text-white">{t('panelTitle')}</h2>
          <ul className="mt-10 space-y-6">
            {[
              { icon: ScrollText, key: 'journal' },
              { icon: ShieldCheck, key: 'reason' },
              { icon: Fingerprint, key: 'access' },
            ].map(({ icon: Icon, key }) => (
              <li key={key} className="flex gap-4">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white/80"><Icon size={15} /></span>
                <div>
                  <p className="text-[14px] font-medium text-white">{t(`points.${key}.title`)}</p>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-white/55">{t(`points.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
