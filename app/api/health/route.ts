import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db/client'

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`
    return NextResponse.json({ status: 'ok' })
  } catch (error) {
    console.error('[health] DB probe failed:', error)
    return NextResponse.json(
      { status: 'error', message: 'database unavailable' },
      { status: 503 }
    )
  }
}
