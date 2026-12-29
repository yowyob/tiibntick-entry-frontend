'use client'

import { broadcastLogout } from '@/lib/admin/client/idle'
import AccountNotice from '@/components/admin/account/AccountNotice'
import { AccountProvider } from '@/components/admin/account/AccountProvider'
import AppLauncher from './AppLauncher'
import IdleGuard from './IdleGuard'
import ThemeToggle from '@/components/layout/ThemeToggle'
import clsx from 'clsx'
import { ChevronDown, Globe, LogOut, Menu, X } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { signOut } from '@/lib/admin/client/logout'
import { NAV, isActive } from '@/lib/admin/nav'
import Brand from './Brand'

type User = { id: string; name: string; email: string }

function initials(user: User): string {
  const source = user.name && user.name !== user.email ? user.name : user.email.split('@')[0]
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase()
}

function Sidebar({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const t = useTranslations('admin.nav')
  return (
    <nav aria-label="Administration" className="flex-1 overflow-y-auto px-3 pb-6">
      {NAV.map((group) => (
        <div key={group.id} className="mt-6 first:mt-2">
          <p className="mb-1.5 px-3 text-[10.5px] font-medium uppercase tracking-[0.16em] text-adm-faint">{t(`groups.${group.id}`)}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item)
              const Icon = item.icon
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={clsx(
                      'group relative flex items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13.5px] transition-colors',
                      active ? 'bg-adm-panel font-medium text-adm-ink shadow-[0_0_0_1px_rgb(var(--adm-line))]' : 'text-adm-mute hover:bg-adm-sunken/70 hover:text-adm-ink',
                    )}
                  >
                    {active && <span className="absolute -left-3 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-adm-accent" />}
                    <Icon size={15} strokeWidth={active ? 2 : 1.7} className={clsx(active ? 'text-adm-accent' : 'text-adm-faint group-hover:text-adm-mute')} />
                    {t(item.key)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function LocaleToggle() {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  return (
    <div className="flex items-center gap-1 rounded-lg border border-adm-line bg-adm-panel p-0.5 text-[12px] font-medium" role="group" aria-label="Langue">
      <Globe size={13} className="mx-1.5 text-adm-faint" aria-hidden />
      {(['fr', 'en'] as const).map((l) => (
        <button key={l} type="button" onClick={() => router.replace(pathname, { locale: l })} aria-pressed={locale === l} className={clsx('rounded-md px-2 py-1 uppercase transition-colors', locale === l ? 'bg-adm-ink text-adm-paper' : 'text-adm-mute hover:text-adm-ink')}>
          {l}
        </button>
      ))}
    </div>
  )
}

/** La photo du compte (stockée par le Kernel, relayée par le Core) ; `null` s'il n'y en a pas ou si elle est indisponible. */
function useAccountPhoto(userId: string): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    let made: string | null = null
    fetch('/api/admin/core/api/v1/actors/me/photo/content', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (alive && b && b.type.startsWith('image/')) { made = URL.createObjectURL(b); setUrl(made) } })
      .catch(() => undefined)
    return () => { alive = false; if (made) URL.revokeObjectURL(made) }
  }, [userId])
  return url
}

function UserMenu({ user }: { user: User }) {
  const photo = useAccountPhoto(user.id)
  const t = useTranslations('admin.shell')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  async function logout() {
    setBusy(true)
    broadcastLogout()
    await signOut()
  }

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-2 rounded-lg border border-adm-line bg-adm-panel py-1 pl-1 pr-2 transition-colors hover:border-adm-faint/50">
        <span className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-md bg-adm-ink text-[11px] font-semibold tracking-wide text-adm-paper">
          {photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photo} alt="" className="h-full w-full object-cover" />
            : initials(user)}
        </span>
        <ChevronDown size={13} className={clsx('text-adm-faint transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div role="menu" className="adm-pop absolute right-0 top-[calc(100%+8px)] z-30 w-64 rounded-xl border border-adm-line bg-adm-panel p-1.5 shadow-[0_16px_40px_-16px_rgba(20,19,15,0.3)]">
          <div className="px-3 pb-2.5 pt-2">
            <p className="truncate text-[13.5px] font-medium text-adm-ink">{user.name || user.email}</p>
            <p className="truncate text-[12.5px] text-adm-faint">{user.email}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-adm-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-adm-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-adm-accent" /> {t('role')}
            </p>
          </div>
          <div className="my-1 h-px bg-adm-hair" />
          <button type="button" role="menuitem" onClick={logout} disabled={busy} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] text-adm-mute transition-colors hover:bg-adm-sunken hover:text-adm-ink disabled:opacity-50">
            <LogOut size={14} /> {t('logout')}
          </button>
        </div>
      )}
    </div>
  )
}

export default function AdminShell({ user, children }: { user: User; children: ReactNode }) {
  const t = useTranslations('admin')
  const pathname = usePathname()
  const [drawer, setDrawer] = useState(false)
  const current = NAV.flatMap((g) => g.items).filter((i) => isActive(pathname, i)).sort((a, b) => b.href.length - a.href.length)[0]

  useEffect(() => setDrawer(false), [pathname])

  return (
    <AccountProvider>
    <IdleGuard />
    <div id="adm-shell" className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col border-r border-adm-line bg-adm-paper lg:flex">
        <div className="px-6 pb-3 pt-6">
          <Link href="/admin" aria-label="TiiBnTick"><Brand tag={t('shell.tag')} /></Link>
        </div>
        <Sidebar pathname={pathname} />
        <div className="border-t border-adm-line px-6 py-4">
          <Link href="/" className="text-[12.5px] text-adm-faint transition-colors hover:text-adm-ink">← {t('shell.backToSite')}</Link>
        </div>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="adm-fade absolute inset-0 bg-[rgb(var(--adm-scrim)/0.4)]" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="adm-slide absolute inset-y-0 left-0 flex w-[268px] flex-col bg-adm-paper shadow-xl">
            <div className="flex items-center justify-between px-6 pb-3 pt-5">
              <Brand tag={t('shell.tag')} />
              <button type="button" onClick={() => setDrawer(false)} className="rounded-lg p-2 text-adm-faint hover:bg-adm-sunken" aria-label={t('common.close')}><X size={16} /></button>
            </div>
            <Sidebar pathname={pathname} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-adm-line bg-adm-paper/85 px-5 backdrop-blur-md lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setDrawer(true)} className="-ml-2 rounded-lg p-2 text-adm-mute hover:bg-adm-sunken lg:hidden" aria-label="Menu"><Menu size={18} /></button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px]">
              <span className="hidden text-adm-faint sm:inline">{t('shell.breadcrumbRoot')}</span>
              {current && (
                <>
                  <span className="hidden text-adm-line sm:inline">/</span>
                  <span className="truncate font-medium text-adm-ink">{t(`nav.${current.key}`)}</span>
                </>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <AppLauncher />
            <ThemeToggle variant="admin" />
            <LocaleToggle />
            <UserMenu user={user} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1240px] px-5 pb-24 pt-10 lg:px-10"><AccountNotice />{children}</main>
      </div>
    </div>
    </AccountProvider>
  )
}
