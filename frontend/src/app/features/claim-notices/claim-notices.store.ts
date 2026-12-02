import { computed, inject, Injectable, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import {
    catchError,
    EMPTY,
    exhaustMap,
    map,
    merge,
    Observable,
    of,
    startWith,
    Subject,
    switchMap,
    tap,
} from 'rxjs'
import {
    ApiError,
    isApiError,
    NETWORK_ERROR_CODE,
    UNEXPECTED_ERROR_CODE,
} from '../../core/api-error.model'
import {
    ClaimNotice,
    ClaimNoticesPage,
    CreateClaimNoticeRequest,
    Policy,
    RegisterClaimNoticeResult,
} from './claim-notices.models'
import { ClaimNoticesService } from './claim-notices.service'

export type AsyncState<T> =
    | { readonly status: 'idle' }
    | { readonly status: 'loading' }
    | { readonly status: 'success'; readonly value: T }
    | { readonly status: 'error'; readonly error: ApiError }

export type ClaimNoticesView = {
    readonly policy: Policy
    readonly claimNotices: readonly ClaimNotice[]
    readonly nextCursor: string | null
}

export type SubmissionOutcome =
    | { readonly status: 'registered'; readonly result: RegisterClaimNoticeResult }
    | { readonly status: 'rejected'; readonly error: ApiError }
    | { readonly status: 'unknown' }
    | { readonly status: 'rateLimited'; readonly retryAfterSeconds: number }

export type SubmissionState =
    { readonly status: 'idle' } | { readonly status: 'submitting' } | SubmissionOutcome

export type LoadMoreState = 'idle' | 'loading' | 'error'

const TOO_MANY_REQUESTS_STATUS = 429
const FIRST_SERVER_ERROR_STATUS = 500
const DEFAULT_RETRY_AFTER_SECONDS = 60

const UNEXPECTED_ERROR: ApiError = {
    statusCode: 0,
    code: UNEXPECTED_ERROR_CODE,
    message: 'Ocurrió un error inesperado.',
}

const toApiErrorOrUnexpected = (error: unknown): ApiError =>
    isApiError(error) ? error : UNEXPECTED_ERROR

export const classifySubmissionFailure = (error: ApiError): SubmissionOutcome => {
    if (error.statusCode === TOO_MANY_REQUESTS_STATUS) {
        return {
            status: 'rateLimited',
            retryAfterSeconds: error.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS,
        }
    }
    const isOutcomeUnknown =
        error.code === NETWORK_ERROR_CODE || error.statusCode >= FIRST_SERVER_ERROR_STATUS
    return isOutcomeUnknown ? { status: 'unknown' } : { status: 'rejected', error }
}

const toView = (page: ClaimNoticesPage): ClaimNoticesView => ({
    policy: page.poliza,
    claimNotices: page.avisos,
    nextCursor: page.siguienteCursor,
})

type PendingSubmission = {
    readonly policyNumber: string
    readonly request: CreateClaimNoticeRequest
}

@Injectable()
export class ClaimNoticesStore {
    private readonly claimNoticesService = inject(ClaimNoticesService)

    private readonly listStateSignal = signal<AsyncState<ClaimNoticesView>>({ status: 'idle' })
    private readonly loadMoreStateSignal = signal<LoadMoreState>('idle')
    private readonly refreshFailedSignal = signal(false)
    private readonly submissionStateSignal = signal<SubmissionState>({ status: 'idle' })
    private readonly policyNumber = signal<string | undefined>(undefined)
    private lastSubmission?: PendingSubmission

    private readonly loadRequests = new Subject<string>()
    private readonly refreshRequests = new Subject<string>()
    private readonly loadMoreRequests = new Subject<void>()
    private readonly submissionRequests = new Subject<PendingSubmission>()
    private readonly submissionOutcomesSubject = new Subject<SubmissionOutcome>()

    readonly listState = this.listStateSignal.asReadonly()
    readonly loadMoreState = this.loadMoreStateSignal.asReadonly()
    readonly refreshFailed = this.refreshFailedSignal.asReadonly()
    readonly submissionState = this.submissionStateSignal.asReadonly()
    readonly submissionOutcomes$: Observable<SubmissionOutcome> =
        this.submissionOutcomesSubject.asObservable()
    readonly view = computed(() => {
        const state = this.listStateSignal()
        return state.status === 'success' ? state.value : undefined
    })
    readonly policy = computed(() => this.view()?.policy)
    readonly isSubmitting = computed(() => this.submissionStateSignal().status === 'submitting')

    constructor() {
        merge(this.initialLoads(), this.refreshes())
            .pipe(takeUntilDestroyed())
            .subscribe(state => this.listStateSignal.set(state))
        this.loadMoreRequests
            .pipe(
                exhaustMap(() => this.fetchNextPage()),
                takeUntilDestroyed(),
            )
            .subscribe()
        this.submissionRequests
            .pipe(
                exhaustMap(submission => this.submit(submission)),
                takeUntilDestroyed(),
            )
            .subscribe(outcome => this.completeSubmission(outcome))
    }

    load(policyNumber: string): void {
        this.policyNumber.set(policyNumber)
        this.submissionStateSignal.set({ status: 'idle' })
        this.lastSubmission = undefined
        this.loadRequests.next(policyNumber)
    }

    reload(): void {
        const policyNumber = this.policyNumber()
        if (policyNumber) {
            this.loadRequests.next(policyNumber)
        }
    }

    refresh(): void {
        const policyNumber = this.policyNumber()
        if (policyNumber) {
            this.refreshRequests.next(policyNumber)
        }
    }

    loadMore(): void {
        this.loadMoreRequests.next()
    }

    register(request: CreateClaimNoticeRequest): void {
        const policyNumber = this.policyNumber()
        if (!policyNumber) {
            return
        }
        this.lastSubmission = { policyNumber, request }
        this.submissionRequests.next(this.lastSubmission)
    }

    retryLastSubmission(): void {
        if (this.lastSubmission) {
            this.submissionRequests.next(this.lastSubmission)
        }
    }

    resetSubmission(): void {
        this.lastSubmission = undefined
        this.submissionStateSignal.set({ status: 'idle' })
    }

    private initialLoads(): Observable<AsyncState<ClaimNoticesView>> {
        return this.loadRequests.pipe(
            switchMap(policyNumber =>
                this.claimNoticesService.listClaimNotices(policyNumber).pipe(
                    map(page => ({ status: 'success' as const, value: toView(page) })),
                    catchError((error: unknown) =>
                        of({ status: 'error' as const, error: toApiErrorOrUnexpected(error) }),
                    ),
                    startWith({ status: 'loading' as const }),
                ),
            ),
            tap(() => this.loadMoreStateSignal.set('idle')),
        )
    }

    private refreshes(): Observable<AsyncState<ClaimNoticesView>> {
        return this.refreshRequests.pipe(
            switchMap(policyNumber =>
                this.claimNoticesService.listClaimNotices(policyNumber).pipe(
                    map(page => ({ status: 'success' as const, value: toView(page) })),
                    tap(() => this.refreshFailedSignal.set(false)),
                    catchError(() => {
                        this.refreshFailedSignal.set(true)
                        return EMPTY
                    }),
                ),
            ),
        )
    }

    private fetchNextPage(): Observable<unknown> {
        const policyNumber = this.policyNumber()
        const currentView = this.view()
        if (!policyNumber || !currentView?.nextCursor) {
            return EMPTY
        }
        this.loadMoreStateSignal.set('loading')
        return this.claimNoticesService.listClaimNotices(policyNumber, currentView.nextCursor).pipe(
            tap(page => {
                this.listStateSignal.set({
                    status: 'success',
                    value: {
                        policy: page.poliza,
                        claimNotices: [...currentView.claimNotices, ...page.avisos],
                        nextCursor: page.siguienteCursor,
                    },
                })
                this.loadMoreStateSignal.set('idle')
            }),
            catchError(() => {
                this.loadMoreStateSignal.set('error')
                return EMPTY
            }),
        )
    }

    private submit({ policyNumber, request }: PendingSubmission): Observable<SubmissionOutcome> {
        this.submissionStateSignal.set({ status: 'submitting' })
        return this.claimNoticesService.registerClaimNotice(policyNumber, request).pipe(
            map(result => ({ status: 'registered' as const, result })),
            catchError((error: unknown) =>
                of(classifySubmissionFailure(toApiErrorOrUnexpected(error))),
            ),
        )
    }

    private completeSubmission(outcome: SubmissionOutcome): void {
        this.submissionStateSignal.set(outcome)
        if (outcome.status === 'registered') {
            this.lastSubmission = undefined
            this.refresh()
        }
        this.submissionOutcomesSubject.next(outcome)
    }
}
