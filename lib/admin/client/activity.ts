/**
 * Registre des requêtes en cours. Il alimente l'animation d'attente longue : toute lecture ou écriture passée par
 * `track` est signalée quand elle dépasse quelques secondes, sans que chaque écran ait à s'en occuper.
 */

export type Pending = { id: number; startedAt: number; write: boolean }

let pending: Pending[] = []
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const snapshot = () => pending

export async function track<T>(work: () => Promise<T>, write = false): Promise<T> {
  const id = ++seq
  pending = [...pending, { id, startedAt: Date.now(), write }]
  emit()
  try {
    return await work()
  } finally {
    pending = pending.filter((p) => p.id !== id)
    emit()
  }
}
