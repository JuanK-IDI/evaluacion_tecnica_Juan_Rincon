export const COLOMBIA_UTC_OFFSET = '-05:00'

const COLOMBIA_UTC_OFFSET_MILLISECONDS = -5 * 60 * 60 * 1000
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
const MILLISECONDS_PER_MINUTE = 60 * 1000

const toColombianWallClock = (instant: Date): Date =>
    new Date(instant.getTime() + COLOMBIA_UTC_OFFSET_MILLISECONDS)

export const startOfColombianCalendarDay = (calendarDate: Date): Date =>
    new Date(calendarDate.getTime() - COLOMBIA_UTC_OFFSET_MILLISECONDS)

export const colombianCalendarDayOf = (instant: Date): Date => {
    const wallClock = toColombianWallClock(instant)
    return new Date(
        Date.UTC(wallClock.getUTCFullYear(), wallClock.getUTCMonth(), wallClock.getUTCDate()),
    )
}

export const addCalendarDays = (calendarDate: Date, days: number): Date =>
    new Date(calendarDate.getTime() + days * MILLISECONDS_PER_DAY)

export const colombianYearOf = (instant: Date): number =>
    toColombianWallClock(instant).getUTCFullYear()

export const truncateToMinute = (instant: Date): Date =>
    new Date(Math.floor(instant.getTime() / MILLISECONDS_PER_MINUTE) * MILLISECONDS_PER_MINUTE)

export const formatColombianDateTime = (instant: Date): string =>
    `${toColombianWallClock(instant).toISOString().slice(0, 19)}${COLOMBIA_UTC_OFFSET}`

export const formatCalendarDate = (calendarDate: Date): string =>
    calendarDate.toISOString().slice(0, 10)
