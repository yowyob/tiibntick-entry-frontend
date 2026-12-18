import type { ReactNode } from 'react'

/** Ce que le sélecteur sait proposer : une liste de ce que le Core expose pour ce type d'identifiant. */
export type PickerKind =
  | 'announcement'
  | 'delivery'
  | 'freelancer'
  | 'client'
  | 'relayPoint'
  | 'user'
  | 'actor'
  | 'incident'
  | 'dispute'
  | 'rating'
  | 'agency'
  | 'intake'
  | 'deliverer'
  | 'driver'
  | 'vehicle'
  | 'branch'
  | 'coreHub'
  | 'staff'
  | 'hub'
  | 'tenant'
  | 'role'
  | 'listing'
  | 'review'
  | 'order'
  | 'campaign'
  | 'provider'
  | 'geoHub'
  | 'poi'
  | 'assignment'
  | 'freelancerOrg'
  | 'tpKyc'
  | 'noList'

export type PickerFact = { label: string; value: ReactNode }

/** Une proposition de la liste : le titre se lit d'un coup d'œil, les faits s'affichent au survol. */
export type PickerItem = {
  id: string
  title: string
  subtitle?: string
  /** Statut brut (affiché avec la pastille de statut). */
  status?: string
  /** Détails affichés au survol et lors de la navigation au clavier. */
  facts: PickerFact[]
  /** Données reprises pour remplir d'autres champs (par exemple le type d'acteur). */
  meta?: Record<string, string>
}

export type PickerContext = {
  tenantId?: string
  locale: string
  /** Traducteur de `admin.picker`. */
  t: (key: string, values?: Record<string, any>) => string
  /** Libellé d'un statut (traduit, ou la valeur brute). */
  status: (value: string) => string
}

export type PickerFilter = { key: string; label: string; options: Array<{ value: string; label: string }>; initial?: string }

export type PickerDef = {
  /** Libellé du bouton et titre de la liste. */
  label: string
  /** Filtre proposé dans la liste (par exemple le statut) : relance la lecture. */
  filter?: (ctx: PickerContext) => PickerFilter
  /** Autre identifiant à choisir d'abord (la liste en dépend), par exemple l'agence pour ses livreurs. */
  scope?: { kind: PickerKind; label: string; /** La liste existe aussi sans parent. */ optional?: boolean }
  /** Lit une page. `scopeId` est l'identifiant du parent choisi ou saisi. */
  load: (args: { ctx: PickerContext; page: number; size: number; filter?: string; scopeId?: string; q?: string }) => Promise<PickerItem[]>
  /** La liste du Core sait chercher (`q`) : la saisie relance la lecture sur tout, pas seulement sur ce qui est chargé. */
  searchable?: boolean
  /** Taille d'une page (sinon la liste est lue d'un coup). */
  paged?: boolean
}

export type PickerBinding = {
  kind: PickerKind
  /** Nom d'un autre champ du même formulaire dont la valeur sert de parent (agence, annonce…). */
  scopeField?: string
  /** Parent déjà connu (l'agence ouverte), sans champ voisin. */
  scopeValue?: string
  /** Remplit d'autres champs avec des valeurs de `meta` de la proposition choisie : { champ: cléMeta }. */
  fills?: Record<string, string>
}
