'use client'

import clsx from 'clsx'
import { AlertCircle, Check, X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

type ToastKind = 'success' | 'error' | 'info'
type ToastItem = { id: number; kind: ToastKind; text: string }
type Api = { success: (text: string) => void; error: (text: string) => void; info: (text: string) => void }

const Ctx = createContext<Api | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((x) => x.id !== id)), [])
  const push = useCallback(
    (kind: ToastKind, text: string) => {
      const id = Date.now() + Math.random()
      setItems((l) => [...l.slice(-3), { id, kind, text }])
      setTimeout(() => dismiss(id), kind === 'error' ? 9000 : 4800)
    },
    [dismiss],
  )
  const api = useMemo<Api>(() => ({ success: (t) => push('success', t), error: (t) => push('error', t), info: (t) => push('info', t) }), [push])

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[min(380px,calc(100vw-2.5rem))] flex-col gap-2" aria-live="polite">
        {items.map((it) => (
          <div key={it.id} role={it.kind === 'error' ? 'alert' : 'status'} className="adm-pop pointer-events-auto flex items-start gap-3 rounded-xl border border-adm-line bg-adm-panel px-4 py-3 shadow-[0_12px_32px_-12px_rgba(20,19,15,0.3)]">
            <span className={clsx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white', it.kind === 'error' ? 'bg-adm-bad' : it.kind === 'success' ? 'bg-adm-ok' : 'bg-adm-ink')}>
              {it.kind === 'error' ? <AlertCircle size={12} /> : <Check size={12} strokeWidth={3} />}
            </span>
            <p className="min-w-0 flex-1 break-words text-[13.5px] leading-snug text-adm-ink">{it.text}</p>
            <button type="button" onClick={() => dismiss(it.id)} className="-mr-1 rounded p-1 text-adm-faint hover:text-adm-ink" aria-label="×">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): Api {
  const v = useContext(Ctx)
  if (!v) throw new Error('useToast doit être utilisé dans <ToastProvider>.')
  return v
}
