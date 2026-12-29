import type { ReactNode } from 'react'
import type { PickerBinding, PickerKind } from '../pickers/types'

export type FilterDef = {
  key: string
  label: string
  type: 'select' | 'text' | 'date' | 'uuid'
  /** Pour un filtre d'identifiant : la liste que charge le bouton de droite (peut dépendre des autres filtres). */
  picker?: PickerKind | ((values: Record<string, string>) => PickerKind)
  options?: Array<{ value: string; label: string }>
  placeholder?: string
  /** Valeur initiale. */
  initial?: string
}

export type ActionField<T = any> = { name: string; label: string; type?: 'text' | 'number' | 'textarea' | 'uuid' | 'select' | 'date' | 'datetime-local'; options?: Array<{ value: string; label: string }>; required?: boolean; placeholder?: string; hint?: string; initial?: (row: T) => string; picker?: PickerBinding }

/** Une décision que l'administrateur peut prendre sur une ligne (carte, fiche ou tableau). */
export type ActionDef<T> = {
  id: string
  label: string
  tone?: 'primary' | 'danger'
  show?: (row: T) => boolean
  title?: string
  text?: string
  confirmLabel?: string
  reason?: 'none' | 'optional' | 'required'
  /** Longueur minimale du motif quand il est obligatoire (10 pour les décisions sur de l'argent). */
  reasonMin?: number
  fields?: ActionField<T>[]
  success?: string
  run: (row: T, reason: string, values: Record<string, string>) => Promise<unknown>
  /** Reçoit la réponse du Core après succès (par exemple un mot de passe temporaire à afficher une seule fois). */
  onResult?: (result: unknown) => void
}

/** Ce qu'une carte de demande affiche : l'essentiel, sans ouvrir la fiche. */
export type CaseCardModel = {
  title: ReactNode
  subtitle?: ReactNode
  status?: unknown
  /** Libellé du statut quand le vocabulaire commun ne convient pas. */
  statusLabel?: string
  /** Date de dépôt : sert à afficher l'ancienneté. */
  since?: unknown
  /** Marque la carte (trait coloré) : à traiter vite, ou en retard. */
  tone?: 'neutral' | 'warn' | 'bad'
  meta?: Array<{ label: string; value: ReactNode }>
}

export type SummaryItem = { label: ReactNode; value: ReactNode }
