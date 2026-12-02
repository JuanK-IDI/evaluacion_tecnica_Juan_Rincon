import { DOCUMENT } from '@angular/common'
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { fromEvent, merge, throttleTime, timer } from 'rxjs'

export const SESSION_IDLE_LIMIT_MILLISECONDS = 5 * 60_000
export const SESSION_WARNING_MILLISECONDS = 60_000

const SESSION_TICK_MILLISECONDS = 1_000
const INTERACTION_EVENTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart', 'input']

export type SessionStatus = 'active' | 'expiring' | 'closed'

export const calculateSessionStatus = (
    idleMilliseconds: number,
    isClosed: boolean,
): SessionStatus => {
    if (isClosed || idleMilliseconds >= SESSION_IDLE_LIMIT_MILLISECONDS) {
        return 'closed'
    }
    const isExpiring =
        idleMilliseconds >= SESSION_IDLE_LIMIT_MILLISECONDS - SESSION_WARNING_MILLISECONDS
    return isExpiring ? 'expiring' : 'active'
}

@Injectable({ providedIn: 'root' })
export class SessionService {
    private readonly document = inject(DOCUMENT)
    private readonly destroyRef = inject(DestroyRef)
    private readonly lastInteractionAt = signal(Date.now())
    private readonly currentTime = signal(Date.now())
    private readonly isClosed = signal(false)
    private readonly idleMilliseconds = computed(
        () => this.currentTime() - this.lastInteractionAt(),
    )

    readonly status = computed(() =>
        calculateSessionStatus(this.idleMilliseconds(), this.isClosed()),
    )
    readonly secondsRemaining = computed(() =>
        Math.max(0, Math.ceil((SESSION_IDLE_LIMIT_MILLISECONDS - this.idleMilliseconds()) / 1_000)),
    )

    start(): void {
        const interactions = INTERACTION_EVENTS.map(eventName =>
            fromEvent(this.document, eventName, { passive: true }),
        )
        merge(...interactions)
            .pipe(throttleTime(SESSION_TICK_MILLISECONDS), takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.registerInteraction())
        timer(0, SESSION_TICK_MILLISECONDS)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.tick())
    }

    registerInteraction(): void {
        if (this.status() === 'closed') {
            return
        }
        this.lastInteractionAt.set(Date.now())
        this.currentTime.set(Date.now())
    }

    restart(): void {
        this.isClosed.set(false)
        this.lastInteractionAt.set(Date.now())
        this.currentTime.set(Date.now())
    }

    private tick(): void {
        this.currentTime.set(Date.now())
        if (this.status() === 'closed') {
            this.isClosed.set(true)
        }
    }
}
