'use client'

import clsx from 'clsx'
import { Search } from 'lucide-react'
import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

const CONTROL =
  'w-full rounded-lg border border-adm-line bg-adm-panel text-adm-ink placeholder:text-adm-faint ' +
  'transition-[border-color,box-shadow] duration-150 hover:border-adm-faint/60 ' +
  'focus:outline-none focus:border-adm-ink/50 focus:ring-4 focus:ring-adm-ink/5 disabled:bg-adm-sunken disabled:text-adm-faint'

export function Field({ label, hint, error, children, className, htmlFor }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={clsx('block', className)}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-[12.5px] font-medium text-adm-ink">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-[12.5px] text-adm-bad" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[12.5px] leading-snug text-adm-faint">{hint}</p>
      ) : null}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; hint?: ReactNode; error?: ReactNode; mono?: boolean; wrapperClassName?: string }

export function Input({ label, hint, error, mono, className, wrapperClassName, id, ...rest }: InputProps) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} className={wrapperClassName} htmlFor={fid}>
      <input id={fid} aria-invalid={!!error} className={clsx(CONTROL, 'h-9 px-3 text-[13.5px]', mono && 'font-adm-mono text-[12.5px]', error && 'border-adm-bad/60', className)} {...rest} />
    </Field>
  )
}

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode; hint?: ReactNode; error?: ReactNode; wrapperClassName?: string }

export function Textarea({ label, hint, error, className, wrapperClassName, id, rows = 3, ...rest }: AreaProps) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} className={wrapperClassName} htmlFor={fid}>
      <textarea id={fid} rows={rows} aria-invalid={!!error} className={clsx(CONTROL, 'resize-y px-3 py-2 text-[13.5px] leading-relaxed', error && 'border-adm-bad/60', className)} {...rest} />
    </Field>
  )
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label?: ReactNode; hint?: ReactNode; error?: ReactNode; wrapperClassName?: string }

export function Select({ label, hint, error, className, wrapperClassName, id, children, ...rest }: SelectProps) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} className={wrapperClassName} htmlFor={fid}>
      <div className="relative">
        <select id={fid} className={clsx(CONTROL, 'h-9 appearance-none pl-3 pr-9 text-[13.5px]', className)} {...rest}>
          {children}
        </select>
        <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-adm-faint" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
          <path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </Field>
  )
}

export function SearchInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={clsx('relative', className)}>
      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-adm-faint" aria-hidden />
      <input type="search" className={clsx(CONTROL, 'h-9 pl-9 pr-3 text-[13.5px]')} {...rest} />
    </div>
  )
}

export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-adm-ink">{label}</p>
        {hint && <p className="mt-0.5 text-[12.5px] leading-snug text-adm-faint">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={typeof label === 'string' ? label : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative mt-0.5 h-[22px] w-[38px] shrink-0 rounded-full border transition-colors duration-200 disabled:opacity-45',
          checked ? 'border-adm-ink bg-adm-ink' : 'border-adm-line bg-adm-sunken',
        )}
      >
        <span className={clsx('absolute top-[2px] h-4 w-4 rounded-full bg-adm-paper shadow-sm transition-all duration-200', checked ? 'left-[18px]' : 'left-[2px]')} />
      </button>
    </div>
  )
}
