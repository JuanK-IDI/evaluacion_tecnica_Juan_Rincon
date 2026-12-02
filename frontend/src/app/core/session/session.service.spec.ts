import { TestBed } from '@angular/core/testing'
import { calculateSessionStatus, SessionService } from './session.service'

const ONE_SECOND = 1_000
const ONE_MINUTE = 60 * ONE_SECOND

const pressKey = (): void => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
}

describe('calculateSessionStatus', () => {
    it.each([
        [4 * ONE_MINUTE - ONE_SECOND, 'active'],
        [4 * ONE_MINUTE, 'expiring'],
        [5 * ONE_MINUTE - ONE_SECOND, 'expiring'],
        [5 * ONE_MINUTE, 'closed'],
    ])('calculateSessionStatus_afterIdle %i ms_returns %s', (idleMilliseconds, expectedStatus) => {
        const status = calculateSessionStatus(idleMilliseconds, false)

        expect(status).toBe(expectedStatus)
    })
})

describe('SessionService', () => {
    let session: SessionService

    beforeEach(() => {
        vi.useFakeTimers()
        TestBed.configureTestingModule({})
        session = TestBed.inject(SessionService)
        session.start()
    })

    afterEach(() => {
        TestBed.resetTestingModule()
        vi.useRealTimers()
    })

    it('start_afterFourMinutesWithoutInteraction_warnsWithOneMinuteLeft', () => {
        vi.advanceTimersByTime(4 * ONE_MINUTE - ONE_SECOND)
        expect(session.status()).toBe('active')

        vi.advanceTimersByTime(ONE_SECOND)

        expect(session.status()).toBe('expiring')
        expect(session.secondsRemaining()).toBe(60)
    })

    it('start_afterFiveMinutesWithoutInteraction_closesSession', () => {
        vi.advanceTimersByTime(5 * ONE_MINUTE)

        expect(session.status()).toBe('closed')
    })

    it('start_whenAdvisorInteractsWhileWarned_restartsIdleCountdown', () => {
        vi.advanceTimersByTime(4 * ONE_MINUTE + 30 * ONE_SECOND)

        pressKey()
        vi.advanceTimersByTime(3 * ONE_MINUTE)

        expect(session.status()).toBe('active')
    })

    it('registerInteraction_afterSessionClosed_keepsSessionClosed', () => {
        vi.advanceTimersByTime(5 * ONE_MINUTE)

        pressKey()
        session.registerInteraction()
        vi.advanceTimersByTime(ONE_SECOND)

        expect(session.status()).toBe('closed')
    })

    it('restart_afterSessionClosed_startsNewActiveSession', () => {
        vi.advanceTimersByTime(5 * ONE_MINUTE)

        session.restart()
        vi.advanceTimersByTime(ONE_SECOND)

        expect(session.status()).toBe('active')
        expect(session.secondsRemaining()).toBe(5 * 60 - 1)
    })
})
