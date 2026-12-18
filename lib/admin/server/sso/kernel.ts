import { parseCoreBody, type CoreResult } from '../gateway'
import { kernelHeaders } from './config'
import type { YowAuthSsoConfig } from './yowauth-sso'

/** Appels du serveur au Kernel pour une session ouverte par le SSO (profil, rafraîchissement, révocation). */
async function call(config: YowAuthSsoConfig, method: 'GET' | 'POST', path: string, headers: Record<string, string>, body?: unknown): Promise<CoreResult> {
  try {
    const res = await fetch(`${config.kernelUrl}${path}`, {
      method,
      headers: kernelHeaders(config, body === undefined ? headers : { 'Content-Type': 'application/json', ...headers }),
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    return parseCoreBody(await res.text(), res.status)
  } catch (err) {
    return { ok: false, status: 502, data: null, code: 'KERNEL_UNREACHABLE', message: err instanceof Error ? err.message : 'Kernel injoignable' }
  }
}

export const kernelProfile = (config: YowAuthSsoConfig, accessToken: string, tenantId: string) =>
  call(config, 'GET', '/api/users/me', { Authorization: `Bearer ${accessToken}`, 'X-Tenant-Id': tenantId })

export const kernelRefresh = (config: YowAuthSsoConfig, refreshToken: string) =>
  call(config, 'POST', '/api/auth/refresh', {}, { refreshToken })

export const kernelLogout = (config: YowAuthSsoConfig, accessToken: string, refreshToken?: string) =>
  call(config, 'POST', '/api/auth/logout', { Authorization: `Bearer ${accessToken}` }, refreshToken ? { refreshToken } : {})
