export type Room = {
  code: string
  capacity: number | null
  buildingId: number | null
  buildingName: string
  roomTypeId: number | null
  roomTypeName: string
  screenTypeId: number | null
  screenTypeName: string
  camera: number | null
  dataShow: number | null
}

type OrdsRow = Record<string, unknown>
type OrdsPage = {
  items?: OrdsRow[]
  hasMore?: boolean
  links?: { rel: string; href: string }[]
}

const base = (import.meta.env.VITE_ROOMS_ORDS_BASE_URL?.trim() || '/ords/fees/rooms-dashboard').replace(/\/$/, '')

function numberOrNull(value: unknown) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function parseRoom(raw: OrdsRow): Room {
  const row = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.toLowerCase(), value]))
  if (!['screen_type_id', 'screen_type_name', 'camera', 'data_show'].every(key => Object.hasOwn(row, key))) {
    throw new Error('خدمة القاعات لم تُحدّث بعد لعرض بيانات الشاشة والكاميرا والداتا شو.')
  }
  const code = String(row.code ?? '').trim()
  if (!code) throw new Error('تحتوي استجابة القاعات على سجل بلا رمز قاعة.')
  return {
    code,
    capacity: numberOrNull(row.capacity),
    buildingId: numberOrNull(row.building_id),
    buildingName: String(row.building_name ?? '').trim(),
    roomTypeId: numberOrNull(row.room_type_id),
    roomTypeName: String(row.room_type_name ?? '').trim(),
    screenTypeId: numberOrNull(row.screen_type_id),
    screenTypeName: String(row.screen_type_name ?? '').trim(),
    camera: numberOrNull(row.camera),
    dataShow: numberOrNull(row.data_show),
  }
}

export async function loadRooms(signal: AbortSignal): Promise<Room[]> {
  const start = new URL(`${base}/rooms/?limit=500`, location.href)
  const seen = new Set<string>()
  const rooms: Room[] = []
  let url: URL | null = start

  while (url) {
    if (seen.has(url.href) || seen.size >= 100) throw new Error('تعذّر إكمال صفحات بيانات القاعات.')
    seen.add(url.href)
    const response = await fetch(url, {
      signal,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`تعذّر تحميل بيانات القاعات (HTTP ${response.status}).`)
    const page = await response.json() as OrdsPage
    if (!Array.isArray(page.items)) throw new Error('استجابة خدمة القاعات لا تحتوي على items.')
    rooms.push(...page.items.map(parseRoom))
    const next = page.links?.find(link => link.rel === 'next')?.href
    if (page.hasMore && !next) throw new Error('استجابة خدمة القاعات غير مكتملة: لا يوجد رابط للصفحة التالية.')
    if (!next) { url = null; continue }
    const candidate: URL = new URL(next, url)
    // ORDS returns an upstream URL even when Vite's development proxy is in use.
    if (start.pathname.startsWith('/api/ords/') && candidate.origin === 'https://eservices.zu.edu.jo' && candidate.pathname.startsWith('/ords/')) {
      candidate.pathname = `/api${candidate.pathname}`
      candidate.host = start.host
      candidate.protocol = start.protocol
    }
    if (candidate.origin !== start.origin || candidate.pathname !== start.pathname) throw new Error('رابط صفحة القاعات التالية خارج الخدمة المحددة.')
    url = candidate
  }
  return rooms
}
