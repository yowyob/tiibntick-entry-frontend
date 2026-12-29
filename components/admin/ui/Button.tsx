'use client'

import clsx from 'clsx'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { useAccount } from '../account/AccountProvider'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid' | 'accent'
export type ButtonSize = 'sm' | 'md'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-adm-ink text-adm-paper hover:bg-adm-ink/85 border border-adm-ink',
  secondary: 'bg-adm-panel text-adm-ink border border-adm-line hover:bg-adm-sunken hover:border-adm-faint/50',
  ghost: 'text-adm-mute hover:text-adm-ink hover:bg-adm-sunken border border-transparent',
  danger: 'bg-adm-panel text-adm-bad border border-adm-bad/30 hover:bg-adm-bad/5 hover:border-adm-bad/60',
  'danger-solid': 'bg-adm-bad text-white border border-adm-bad hover:bg-adm-bad/90',
  accent: 'bg-adm-accent text-white border border-adm-accent hover:bg-adm-accent/90',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-9 px-4 text-[13.5px] gap-2',
}

export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra?: string) {
  return clsx(
    'inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap select-none',
    'transition-[background-color,border-color,color,opacity] duration-150',
    'disabled:opacity-45 disabled:pointer-events-none',
    VARIANTS[variant],
    SIZES[size],
    extra,
  )
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  icon?: ReactNode
  /**
   * Action qui écrit au Core. Grisée tant que le compte est restreint, suspendu ou banni (le Core la refuserait) : le
   * bandeau du compte dit pourquoi. Hors de la console (pas de bandeau), le bouton reste actif.
   */
  write?: boolean
}

export default function Button({ variant = 'secondary', size = 'md', loading, icon, className, children, disabled, type = 'button', write, ...rest }: Props) {
  const { canWrite } = useAccount()
  const t = useTranslations('admin.account')
  const blocked = !!write && !canWrite
  const button = (
    <button type={type} disabled={disabled || loading || blocked} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? <Loader2 size={14} className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
  // Un bouton désactivé ne reçoit pas la souris : l'explication est portée par l'enveloppe.
  return blocked ? <span title={t('writeDisabled')} className="inline-flex">{button}</span> : button
}
