import { env } from '../../lib/env'
import { logger } from '../../lib/logger'

export type Point = { lat: number; lng: number }

function straightLineKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

const round = (km: number) => Math.round(km * 10) / 10

/**
 * Actual driving distance (Mapbox Directions). The same function prices both the
 * on-screen quote and the card charge, so they always match.
 * Throws nothing: without a token or a route it falls back to straight-line and
 * logs it, so booking never stops working.
 */
export async function drivingDistanceKm(from: Point, to: Point): Promise<number> {
  if (env.MAPBOX_TOKEN) {
    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${from.lng},${from.lat};${to.lng},${to.lat}` +
        `?overview=false&access_token=${encodeURIComponent(env.MAPBOX_TOKEN)}`
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
      const body = (await res.json()) as { routes?: { distance: number }[]; message?: string }
      const metres = body.routes?.[0]?.distance
      if (res.ok && typeof metres === 'number') return round(metres / 1000)
      logger.warn('Mapbox directions returned no route', { status: res.status, message: body.message })
    } catch (err) {
      logger.warn('Mapbox directions failed', { error: err instanceof Error ? err.message : String(err) })
    }
  } else {
    logger.warn('MAPBOX_TOKEN not set — pricing uses straight-line distance')
  }
  return round(straightLineKm(from, to))
}
