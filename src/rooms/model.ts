import type { Room } from './api'

export type RoomCategory = 'classroom' | 'lab' | 'computer-lab' | 'unspecified'

export function roomCategory(room: Room): RoomCategory {
  if (room.roomTypeId === 1) return 'classroom'
  if (room.roomTypeId === 2) return 'lab'
  if (room.roomTypeId === 3) return 'computer-lab'
  return 'unspecified'
}

export const categoryLabel: Record<RoomCategory, string> = {
  classroom: 'قاعة',
  lab: 'مختبر',
  'computer-lab': 'مختبر حاسوب',
  unspecified: 'غير محدد',
}

export const isBusinessIncubatorRoom = (room: Room) => /^\d+\s*ح$/u.test(room.code.trim())
export const buildingLabel = (room: Room) => isBusinessIncubatorRoom(room) ? 'حاضنة الأعمال' : room.buildingName || 'مبنى غير محدد'
export const seatCount = (room: Room) => room.capacity && room.capacity > 0 ? room.capacity : 0
