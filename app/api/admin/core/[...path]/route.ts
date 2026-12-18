import type { NextRequest } from 'next/server'
import { proxyToCore } from '@/lib/admin/server/proxy'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ path: string[] }> }

const handle = async (req: NextRequest, ctx: Ctx) => proxyToCore(req, (await ctx.params).path)

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
export const DELETE = handle
