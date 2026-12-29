/** Version des conditions d'utilisation : 1 à 16 caractères, sans espace (le Core répond 400 sinon) ; vide = ne rien exiger. */
export const TERMS_VERSION_MAX = 16

export type TermsProblem = 'tooLong' | 'spaces'

export function termsVersionProblem(raw: string): TermsProblem | undefined {
  const v = raw.trim()
  if (v === '') return undefined
  if (/\s/.test(v)) return 'spaces'
  if (v.length > TERMS_VERSION_MAX) return 'tooLong'
  return undefined
}
