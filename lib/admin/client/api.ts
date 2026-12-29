/**
 * Client de l'API du Core, côté navigateur. Tous les appels passent par le relais /api/admin/core (cookie de session
 * httpOnly) : aucun jeton ni aucune clé n'est jamais manipulé par ce code.
 */
import { emitRefusal, describeRefusal, readRefusal } from './account'
import type { Refusal } from '../refusal'
import { track } from './activity'

export class ApiError extends Error {
  status: number
  code?: string
  violations: string[]
  /** Refus du Core pour cause de compte (restreint, suspendu, banni) ou d'identité : l'état de la personne, pas une panne. */
  refusal?: Refusal
  constructor(status: number, message: string, code?: string, violations: string[] = [], refusal?: Refusal) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.violations = violations
    this.refusal = refusal
  }
}

type Query = Record<string, string | number | boolean | null | undefined>

export type RequestOptions = { query?: Query; body?: unknown; signal?: AbortSignal }

const BASE = '/api/admin/core'

/** Au-delà, la requête est abandonnée (le relais du serveur coupe lui-même à 30 s). */
const TIMEOUT_MS = 35_000
/** Indisponibilités passagères : une lecture est rejouée une fois. Une écriture ne l'est jamais. */
const TRANSIENT = new Set([502, 503, 504])

export function loginPath(): string {
  const lang = typeof document !== 'undefined' ? document.documentElement.lang : ''
  return `/${lang === 'en' ? 'en' : 'fr'}/admin/login`
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${BASE}/${path.replace(/^\/+/, '')}`, window.location.origin)
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  return url.pathname + url.search
}

/** Extrait un message lisible d'une erreur du Core (enveloppe ApiResponse, ProblemDetail, ou texte brut). */
function explain(body: any, status: number): { message: string; code?: string; violations: string[] } {
  const err = body?.error && typeof body.error === 'object' ? body.error : null
  const violations: string[] = []
  for (const v of [...(err?.violations ?? []), ...(body?.violations ?? []), ...(body?.errors ?? [])]) {
    if (typeof v === 'string') violations.push(v)
    else if (v?.message) violations.push(v.field ? `${v.field} : ${v.message}` : String(v.message))
  }
  const message =
    (typeof body?.message === 'string' && body.message) ||
    (typeof err?.message === 'string' && err.message) ||
    (typeof body?.detail === 'string' && body.detail) ||
    (typeof body?.error === 'string' && body.error) ||
    ''
  const code = (typeof body?.errorCode === 'string' && body.errorCode) || (typeof err?.code === 'string' && err.code) || (typeof body?.code === 'string' && body.code) || undefined
  return { message: message || `HTTP ${status}`, code, violations }
}

/** Panne de réseau ou délai dépassé, dans la langue de la page. */
function offline(err: unknown): ApiError {
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en'
  const late = err instanceof Error && err.name === 'TimeoutError'
  const message = late
    ? en ? 'The server did not answer in time.' : 'Le serveur n’a pas répondu à temps.'
    : en ? 'The server cannot be reached. Check your connection.' : 'Le serveur est injoignable. Vérifiez votre connexion.'
  return new ApiError(0, message, late ? 'TIMEOUT' : 'NETWORK')
}

async function send(method: string, path: string, opts: RequestOptions): Promise<Response> {
  const hasBody = opts.body !== undefined
  const attempt = () =>
    fetch(buildUrl(path, opts.query), {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(hasBody ? { 'Content-Type': 'application/json' } : {}) },
      body: hasBody ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: opts.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    })
  const retriable = method === 'GET'
  try {
    const res = await attempt()
    if (!retriable || !TRANSIENT.has(res.status)) return res
  } catch (err) {
    if (opts.signal?.aborted) throw err
    if (!retriable || (err as Error).name === 'TimeoutError') throw offline(err)
  }
  await new Promise((resolve) => setTimeout(resolve, 800))
  try {
    return await attempt()
  } catch (err) {
    throw offline(err)
  }
}

export function api<T = any>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  return track(async () => (await request<T>(method, path, opts)).body, method !== 'GET')
}

async function request<T>(method: string, path: string, opts: RequestOptions): Promise<{ body: T; headers: Headers }> {
  const res = await send(method, path, opts)
  const text = await res.text()
  let body: any = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = { message: text.slice(0, 300) }
    }
  }
  if (res.status === 401 && typeof window !== 'undefined') {
    window.location.assign(loginPath())
    throw new ApiError(401, 'Session expirée', body?.code)
  }
  if (!res.ok || body?.success === false) {
    const refusal = readRefusal(res.status, body)
    if (refusal) {
      // Le bandeau du compte l'explique ; l'erreur garde le motif du Core, ou la phrase courte de la langue de la page.
      emitRefusal(refusal)
      const reason = refusal.kind === 'ACCOUNT' ? refusal.reason : undefined
      throw new ApiError(res.status, describeRefusal(refusal) ?? reason ?? refusal.code, refusal.code, [], refusal)
    }
    const e = explain(body, res.status)
    throw new ApiError(res.status, e.message, e.code, e.violations)
  }
  return { body: body as T, headers: res.headers }
}

/** Lecture d'un contenu texte (CSV) : même relais, même gestion des refus que `api`, mais la réponse n'est pas du JSON. */
export async function getText(path: string, query?: Query, accept = 'text/csv', signal?: AbortSignal): Promise<string> {
  return track(async () => {
    const res = await fetch(buildUrl(path, query), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: accept },
      cache: 'no-store',
      signal: signal ?? AbortSignal.timeout(TIMEOUT_MS),
    }).catch((err) => { throw offline(err) })
    const text = await res.text()
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.assign(loginPath())
      throw new ApiError(401, 'Session expirée')
    }
    if (!res.ok) {
      let body: any = null
      try { body = JSON.parse(text) } catch { body = { message: text.slice(0, 300) } }
      const refusal = readRefusal(res.status, body)
      if (refusal) {
        emitRefusal(refusal)
        throw new ApiError(res.status, describeRefusal(refusal) ?? refusal.code, refusal.code, [], refusal)
      }
      const e = explain(body, res.status)
      throw new ApiError(res.status, e.message, e.code, e.violations)
    }
    return text
  }, false)
}

export const get = <T = any>(path: string, query?: Query, signal?: AbortSignal) => api<T>('GET', path, { query, signal })
export const post = <T = any>(path: string, body?: unknown, query?: Query) => api<T>('POST', path, { body, query })
export const put = <T = any>(path: string, body?: unknown, query?: Query) => api<T>('PUT', path, { body, query })
export const patch = <T = any>(path: string, body?: unknown, query?: Query) => api<T>('PATCH', path, { body, query })
export const del = <T = any>(path: string, query?: Query) => api<T>('DELETE', path, { query })

export type ListPage<T> = { items: T[]; total: number | null }

/** Une page de liste et, quand le Core le donne (`X-Total-Count`), le nombre total derrière les filtres. */
export function getPage<T = any>(path: string, query?: Query): Promise<ListPage<T>> {
  return track(async () => {
    const { body, headers } = await request('GET', path, { query })
    const total = headers.get('x-total-count')
    return { items: unwrapList<T>(body), total: total === null ? null : Number(total) }
  })
}

/** Le Core répond tantôt en objet brut, tantôt en enveloppe {success, data}. */
export function unwrap<T = any>(json: any): T {
  if (json && typeof json === 'object' && !Array.isArray(json) && 'data' in json && ('success' in json || 'status' in json)) return json.data as T
  return json as T
}

/** Liste d'éléments, quelle que soit la forme : tableau, {data: []}, {data: {content: []}}, {content: []}, {items: []}. */
export function unwrapList<T = any>(json: any): T[] {
  const v = unwrap(json)
  if (Array.isArray(v)) return v as T[]
  for (const k of ['content', 'items', 'results', 'data']) {
    if (Array.isArray(v?.[k])) return v[k] as T[]
  }
  // Enveloppe sans drapeau de succès : {data: {content: []}}.
  if (v && typeof v === 'object' && v.data && typeof v.data === 'object') return unwrapList<T>(v.data)
  return []
}

/** Message d'erreur affichable (avec les violations de champs quand le Core les détaille). */
export function errorText(err: unknown, fallback = 'Une erreur est survenue.'): string {
  if (err instanceof ApiError) return err.violations.length ? `${err.message} — ${err.violations.join(' ; ')}` : err.message
  return err instanceof Error ? err.message : fallback
}
