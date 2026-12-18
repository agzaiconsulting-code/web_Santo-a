// src/lib/calendar.ts
import { isDateInRange, todayISO } from '@/lib/utils'
import type { Reservation, User } from '@/types'

export type DayState =
  | 'past'
  | 'reserved'
  | 'august-blocked'
  | 'prev-year-blocked'
  | 'selected-start'
  | 'selected-end'
  | 'in-range'
  | 'today'
  | 'available'

export interface DayInfo {
  date: string        // 'YYYY-MM-DD'
  dayOfMonth: number
  state: DayState
  hasGoldDot: boolean
  isPast?: boolean
  reserverName?: string
  reservationId?: string
}

export function getDayInfo(
  date: string,
  dayOfMonth: number,
  reservations: Reservation[],
  currentUser: User,
  augustFamilyId: string | null,
  userPrevYearReservations: Reservation[],
  selectedStart: string | null,
  selectedEnd: string | null,
  isAdmin?: boolean,
): DayInfo {
  const today = todayISO()
  const hasGoldDot = date === today
  const isPast = date < today

  // 1. Pasado (excluyendo hoy) — admin puede seleccionar días pasados
  if (!isAdmin && isPast) {
    return { date, dayOfMonth, state: 'past', hasGoldDot: false }
  }

  // 2. Reservado
  const coveringReservation = reservations.find(r =>
    r.status === 'active' && isDateInRange(date, r.check_in, r.check_out)
  )
  if (coveringReservation) {
    const u = coveringReservation.user
    const reserverName = u ? `${u.first_name} ${u.last_name}` : 'Reservado'
    return { date, dayOfMonth, state: 'reserved', hasGoldDot, isPast, reserverName, reservationId: coveringReservation.id }
  }

  // 3. Agosto bloqueado
  const isAugust = date.substring(5, 7) === '08'
  if (isAugust && augustFamilyId !== null && currentUser.family_id !== augustFamilyId) {
    return { date, dayOfMonth, state: 'august-blocked', hasGoldDot, isPast }
  }

  // 4. Días disfrutados el año anterior (asume fechas con año de 4 dígitos, rango 1000–9999)
  if (userPrevYearReservations.length > 0) {
    const prevYearDate = `${parseInt(date.slice(0, 4)) - 1}${date.slice(4)}`
    const blockedByPrevYear = userPrevYearReservations.some(r =>
      r.status === 'active' &&
      prevYearDate >= r.check_in &&
      prevYearDate < r.check_out
    )
    if (blockedByPrevYear) {
      return { date, dayOfMonth, state: 'prev-year-blocked', hasGoldDot, isPast }
    }
  }

  // 5. Selección activa
  if (date === selectedStart) {
    return { date, dayOfMonth, state: 'selected-start', hasGoldDot, isPast }
  }
  if (date === selectedEnd) {
    return { date, dayOfMonth, state: 'selected-end', hasGoldDot, isPast }
  }
  if (selectedStart && selectedEnd && date > selectedStart && date < selectedEnd) {
    return { date, dayOfMonth, state: 'in-range', hasGoldDot, isPast }
  }

  // 6. Hoy disponible
  if (hasGoldDot) {
    return { date, dayOfMonth, state: 'today', hasGoldDot: true }
  }

  return { date, dayOfMonth, state: 'available', hasGoldDot: false, isPast }
}

export function isDaySelectable(state: DayState): boolean {
  return state === 'available' || state === 'today' || state === 'selected-start' || state === 'in-range'
}

export function hasReservationConflict(
  checkIn: string,
  checkOut: string,
  reservations: Reservation[],
): boolean {
  return reservations.some(r =>
    r.status === 'active' &&
    r.check_in < checkOut &&
    r.check_out > checkIn
  )
}
