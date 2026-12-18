'use client'

import { Clock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { loginPath } from '@/lib/admin/client/api'
import { signOut } from '@/lib/admin/client/logout'
import { ACTIVITY_KEY, LOGOUT_KEY, broadcastLogout, formatCountdown, formatElapsed } from '@/lib/admin/client/idle'
import Button from '../ui/Button'

type Cfg = { warnMs: number; logoutMs: number; loginAt: number | null; skew: number }

const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const

/**
 * Surveille l'inactivité de l'administrateur.
 *  - Tant qu'il est actif, la session est maintenue : un signal (au plus toutes les 2 minutes) renouvelle le jeton avec le jeton de rafraîchissement.
 *  - Après `warnMs` sans activité (10 min), une fenêtre fige la page et propose de rester connecté ou de se déconnecter. L'afficher ne déconnecte pas.
 *  - Après `logoutMs` sans activité (30 min), la déconnexion est automatique, fenêtre affichée ou non.
 * Les durées viennent du serveur ; le calcul se fait sur des horodatages (pas sur un compteur), donc un poste mis en veille est jugé à son réveil.
 */
export default function IdleGuard() {
  const t = useTranslations('admin.idle')
  const [cfg, setCfg] = useState<Cfg | null>(null)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const last = useRef(Date.now())
  const lastTouch = useRef(0)
  const openRef = useRef(false)
  const leaving = useRef(false)
  const stay = useRef<HTMLButtonElement>(null)

  const leave = useCallback(async (auto: boolean) => {
    if (leaving.current) return
    leaving.current = true
    setBusy(true)
    broadcastLogout()
    await signOut(auto ? 'idle' : undefined)
  }, [])

  const touch = useCallback(async (): Promise<boolean> => {
    lastTouch.current = Date.now()
    try {
      const res = await fetch('/api/admin/auth/session/touch', { method: 'POST', credentials: 'same-origin' })
      if (res.status === 401) {
        window.location.assign(loginPath())
        return false
      }
      await res.text().catch(() => '') // on lit toujours la réponse : une réponse non consommée reste « en cours » côté navigateur
      return res.ok
    } catch {
      return false // réseau coupé : la prochaine tentative suivra, la session serveur a sa propre garde
    }
  }, [])

  // Délais, début de session et décalage d'horloge avec le serveur.
  useEffect(() => {
    let alive = true
    fetch('/api/admin/auth/session', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive || !j?.idle) return
        setCfg({ warnMs: j.idle.warnMs, logoutMs: j.idle.logoutMs, loginAt: j.loginAt ?? null, skew: typeof j.now === 'number' ? j.now - Date.now() : 0 })
      })
      .catch(() => {})
    void touch() // ouvrir ou recharger la console compte comme une activité
    return () => {
      alive = false
    }
  }, [touch])

  // Activité de la personne.
  useEffect(() => {
    const bump = () => {
      if (openRef.current || leaving.current) return // la page est figée : seuls les boutons comptent
      const n = Date.now()
      if (n - last.current < 500) return
      last.current = n
      try {
        localStorage.setItem(ACTIVITY_KEY, String(n))
      } catch {}
    }
    EVENTS.forEach((e) => window.addEventListener(e, bump, { passive: true, capture: true }))
    const storage = (e: StorageEvent) => {
      if (e.key === LOGOUT_KEY && e.newValue && !leaving.current) {
        leaving.current = true
        window.location.assign(loginPath())
      }
    }
    window.addEventListener('storage', storage)
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, bump, { capture: true }))
      window.removeEventListener('storage', storage)
    }
  }, [])

  // Horloge : une fois par seconde (et au retour sur l'onglet, car les minuteurs d'un onglet masqué sont ralentis).
  useEffect(() => {
    if (!cfg) return
    const every = Math.max(1000, Math.min(120_000, cfg.warnMs / 2))
    const tick = () => {
      const n = Date.now()
      let stored = 0
      try {
        stored = Number(localStorage.getItem(ACTIVITY_KEY)) || 0
      } catch {}
      // Activité dans un autre onglet : la personne est là, on repart de zéro (et on ferme l'avertissement).
      if (stored > last.current) {
        last.current = stored
        if (openRef.current) {
          openRef.current = false
          setOpen(false)
        }
      }
      const idle = n - last.current
      if (idle >= cfg.logoutMs) {
        void leave(true)
        return
      }
      if (idle >= cfg.warnMs) {
        if (!openRef.current) {
          openRef.current = true
          setOpen(true)
        }
        setNow(n)
        return
      }
      if (last.current > lastTouch.current && n - lastTouch.current >= every) void touch()
    }
    tick()
    const id = window.setInterval(tick, 1000)
    const vis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', vis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [cfg, leave, touch])

  // Page figée : tout ce qui est derrière la fenêtre devient inerte (ni clic, ni clavier, ni lecteur d'écran).
  useEffect(() => {
    if (!open) return
    const shell = document.getElementById('adm-shell')
    shell?.setAttribute('inert', '')
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    stay.current?.focus()
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') e.preventDefault() // pas de fermeture accidentelle : il faut choisir
      if (e.key === 'Tab') {
        const items = Array.from(document.querySelectorAll<HTMLElement>('[data-idle-dialog] button:not([disabled])'))
        if (items.length === 0) return
        const first = items[0]
        const lastEl = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          lastEl.focus()
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', keys)
    return () => {
      document.removeEventListener('keydown', keys)
      shell?.removeAttribute('inert')
      document.body.style.overflow = overflow
    }
  }, [open])

  async function keepAlive() {
    setBusy(true)
    const n = Date.now()
    last.current = n
    try {
      localStorage.setItem(ACTIVITY_KEY, String(n))
    } catch {}
    openRef.current = false
    setOpen(false)
    await touch()
    setBusy(false)
  }

  if (!open || !cfg) return null
  const idle = now - last.current
  const remaining = cfg.logoutMs - idle
  const connected = cfg.loginAt ? now + cfg.skew - cfg.loginAt : null
  const progress = Math.min(1, Math.max(0, idle / cfg.logoutMs))

  return createPortal(
    <div className="adm">
      <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
        <div className="adm-fade fixed inset-0 bg-[rgb(var(--adm-scrim)/0.5)] backdrop-blur-[3px]" aria-hidden />
        <div
          data-idle-dialog
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="adm-idle-title"
          aria-describedby="adm-idle-text"
          className="adm-pop relative w-full max-w-md rounded-2xl border border-adm-line bg-adm-panel shadow-[0_24px_60px_-20px_rgba(20,19,15,0.45)]"
        >
          <div className="px-7 pt-7">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-adm-accent-soft text-adm-accent">
              <Clock size={19} />
            </span>
            <h2 id="adm-idle-title" className="mt-4 font-adm-serif text-[30px] leading-tight text-adm-ink">{t('title')}</h2>
            <p id="adm-idle-text" className="mt-2 text-[14px] leading-relaxed text-adm-mute">{t('text')}</p>
          </div>

          <dl className="mx-7 mt-5 divide-y divide-adm-hair rounded-xl border border-adm-line">
            {connected !== null && (
              <div className="flex items-center justify-between px-4 py-2.5 text-[13.5px]">
                <dt className="text-adm-mute">{t('connectedFor')}</dt>
                <dd className="tnum font-medium text-adm-ink">{formatElapsed(connected)}</dd>
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-2.5 text-[13.5px]">
              <dt className="text-adm-mute">{t('idleFor')}</dt>
              <dd className="tnum font-medium text-adm-ink">{formatElapsed(idle)}</dd>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-[13.5px]">
              <dt className="text-adm-mute">{t('logoutIn')}</dt>
              <dd className="tnum font-semibold text-adm-accent" role="timer" aria-live="off">{formatCountdown(remaining)}</dd>
            </div>
          </dl>
          <div className="mx-7 mt-3 h-1 overflow-hidden rounded-full bg-adm-sunken" aria-hidden>
            <div className="h-full rounded-full bg-adm-accent transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
          </div>

          <div className="flex items-center justify-end gap-2 px-7 pb-6 pt-6">
            <Button variant="secondary" onClick={() => void leave(false)} disabled={busy}>{t('logout')}</Button>
            <button
              ref={stay}
              type="button"
              onClick={() => void keepAlive()}
              disabled={busy}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-adm-ink px-4 text-[13.5px] font-medium text-adm-paper transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {t('stay')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
