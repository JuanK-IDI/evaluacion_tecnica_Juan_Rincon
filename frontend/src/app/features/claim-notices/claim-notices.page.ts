import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    inject,
    Injector,
    input,
    signal,
} from '@angular/core'
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop'
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { Title } from '@angular/platform-browser'
import { Router } from '@angular/router'
import { interval, map } from 'rxjs'
import { AlertComponent } from '../../shared/ui/alert.component'
import { ButtonDirective } from '../../shared/ui/button.directive'
import { FormControlDirective } from '../../shared/ui/form-control.directive'
import { FormFieldComponent } from '../../shared/ui/form-field.component'
import {
    describeFieldError,
    documentNumberMatchesTypeValidator,
    normalizeText,
    normalizeUppercaseText,
    occurredAtValidator,
    plateMatchesPolicyValidator,
    trimmedPatternValidator,
} from './claim-notice.validators'
import {
    CITY_PATTERN,
    CLAIM_NOTICE_FIELDS,
    ClaimNoticeField,
    CreateClaimNoticeRequest,
    DESCRIPTION_MAX_LENGTH,
    DESCRIPTION_PATTERN,
    DOCUMENT_TYPE_LABELS,
    DOCUMENT_TYPES,
    DocumentType,
    EVENT_TYPE_LABELS,
    EVENT_TYPES,
    EventType,
    FIELD_CONTROL_IDS,
    PHONE_PATTERN,
    PLATE_FORMAT_HINTS,
    PLATE_PATTERN,
    POLICY_NUMBER_PATTERN,
} from './claim-notices.models'
import { ClaimNoticesStore, SubmissionOutcome } from './claim-notices.store'
import { toColombianLocalDateTime, toOccurredAtPayload } from './colombia-time'
import { ClaimNoticeConfirmationComponent } from './components/claim-notice-confirmation.component'
import { ClaimNoticesTableComponent } from './components/claim-notices-table.component'
import { PolicySummaryComponent } from './components/policy-summary.component'

const MAX_DATE_REFRESH_MILLISECONDS = 30_000
const POLICY_NOT_FOUND_CODE = 'POLIZA_NO_EXISTE'

const FIELD_HINTS: Readonly<Partial<Record<ClaimNoticeField, string>>> = {
    fechaOcurrencia: 'Hora de Colombia. No puede ser posterior a la fecha y hora actual.',
    descripcion: `Relato del asegurado, de 10 a ${DESCRIPTION_MAX_LENGTH} caracteres.`,
    'conductor.numeroDocumento': 'Sin puntos ni espacios.',
    'conductor.telefono': 'Celular (3…) o fijo (60…), 10 dígitos.',
}

const isEventType = (value: string): value is EventType =>
    EVENT_TYPES.some(eventType => eventType === value)

const isDocumentType = (value: string): value is DocumentType =>
    DOCUMENT_TYPES.some(documentType => documentType === value)

const isClaimNoticeField = (value: string | undefined): value is ClaimNoticeField =>
    CLAIM_NOTICE_FIELDS.some(field => field === value)

@Component({
    selector: 'app-claim-notices-page',
    imports: [
        ReactiveFormsModule,
        AlertComponent,
        ButtonDirective,
        FormControlDirective,
        FormFieldComponent,
        PolicySummaryComponent,
        ClaimNoticesTableComponent,
        ClaimNoticeConfirmationComponent,
    ],
    providers: [ClaimNoticesStore],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './claim-notices.page.html',
})
export class ClaimNoticesPage {
    readonly numero = input<string>()

    protected readonly store = inject(ClaimNoticesStore)
    private readonly formBuilder = inject(NonNullableFormBuilder)
    private readonly router = inject(Router)
    private readonly title = inject(Title)
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
    private readonly injector = inject(Injector)

    protected readonly eventTypes = EVENT_TYPES
    protected readonly eventTypeLabels = EVENT_TYPE_LABELS
    protected readonly documentTypes = DOCUMENT_TYPES
    protected readonly documentTypeLabels = DOCUMENT_TYPE_LABELS
    protected readonly controlIds = FIELD_CONTROL_IDS
    protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH
    protected readonly policyNotFoundCode = POLICY_NOT_FOUND_CODE

    protected readonly submitted = signal(false)
    protected readonly lookupSubmitted = signal(false)
    protected readonly validationSummary = signal('')

    protected readonly lookupForm = this.formBuilder.group({
        policyNumber: [
            '',
            [
                Validators.required,
                trimmedPatternValidator(POLICY_NUMBER_PATTERN, normalizeUppercaseText),
            ],
        ],
    })

    protected readonly claimNoticeForm = this.formBuilder.group({
        placa: [
            '',
            [
                Validators.required,
                trimmedPatternValidator(PLATE_PATTERN, normalizeUppercaseText),
                plateMatchesPolicyValidator(() => this.store.policy()),
            ],
        ],
        fechaOcurrencia: [
            '',
            [
                Validators.required,
                occurredAtValidator(
                    () => this.store.policy(),
                    () => new Date(),
                ),
            ],
        ],
        tipoEvento: ['', Validators.required],
        ciudad: ['', [Validators.required, trimmedPatternValidator(CITY_PATTERN)]],
        descripcion: ['', [Validators.required, trimmedPatternValidator(DESCRIPTION_PATTERN)]],
        conductor: this.formBuilder.group({
            tipoDocumento: ['', Validators.required],
            numeroDocumento: ['', [Validators.required, documentNumberMatchesTypeValidator]],
            telefono: ['', [Validators.required, trimmedPatternValidator(PHONE_PATTERN)]],
        }),
    })

    private readonly now = toSignal(
        interval(MAX_DATE_REFRESH_MILLISECONDS).pipe(map(() => new Date())),
        { initialValue: new Date() },
    )
    private readonly description = toSignal(
        this.claimNoticeForm.controls.descripcion.valueChanges,
        { initialValue: '' },
    )

    protected readonly maxOccurredAt = computed(() => toColombianLocalDateTime(this.now()))
    protected readonly descriptionLength = computed(() => this.description().length)
    protected readonly plateHint = computed(() => {
        const policy = this.store.policy()
        return policy ? PLATE_FORMAT_HINTS[policy.clase] : undefined
    })
    protected readonly registeredResult = computed(() => {
        const state = this.store.submissionState()
        return state.status === 'registered' ? state.result : undefined
    })
    protected readonly generalSubmissionError = computed(() => {
        const state = this.store.submissionState()
        return state.status === 'rejected' && !isClaimNoticeField(state.error.field)
            ? state.error
            : undefined
    })

    constructor() {
        toObservable(this.numero)
            .pipe(takeUntilDestroyed())
            .subscribe(policyNumber => this.openPolicy(policyNumber))
        this.claimNoticeForm.controls.conductor.controls.tipoDocumento.valueChanges
            .pipe(takeUntilDestroyed())
            .subscribe(() =>
                this.claimNoticeForm.controls.conductor.controls.numeroDocumento.updateValueAndValidity(),
            )
        this.store.submissionOutcomes$
            .pipe(takeUntilDestroyed())
            .subscribe(outcome => this.handleSubmissionOutcome(outcome))
    }

    protected lookupPolicy(): void {
        this.lookupSubmitted.set(true)
        const control = this.lookupForm.controls.policyNumber
        if (control.invalid) {
            control.markAsTouched()
            this.focusElement('#numero-poliza')
            return
        }
        void this.router.navigate(['/polizas', normalizeUppercaseText(control.value)])
    }

    protected lookupError(): string | undefined {
        const control = this.lookupForm.controls.policyNumber
        const isVisible = control.invalid && (control.touched || this.lookupSubmitted())
        return isVisible
            ? 'Número de póliza: formato AUT- seguido de 7 dígitos (AUT-0004127).'
            : undefined
    }

    protected fieldError(field: ClaimNoticeField): string | undefined {
        const control = this.claimNoticeForm.get(field)
        if (!control || control.valid || !(control.touched || this.submitted())) {
            return undefined
        }
        return describeFieldError(field, control.errors, this.store.policy())
    }

    protected describedBy(field: ClaimNoticeField): string | null {
        const controlId = FIELD_CONTROL_IDS[field]
        const ids = [
            this.fieldHint(field) ? `${controlId}-hint` : '',
            this.fieldError(field) ? `${controlId}-error` : '',
        ].filter(id => id !== '')
        return ids.length > 0 ? ids.join(' ') : null
    }

    protected fieldHint(field: ClaimNoticeField): string | undefined {
        return field === 'placa' ? this.plateHint() : FIELD_HINTS[field]
    }

    protected submitClaimNotice(): void {
        this.submitted.set(true)
        const request = this.buildRequest()
        if (this.claimNoticeForm.invalid || !request) {
            this.claimNoticeForm.markAllAsTouched()
            this.announceInvalidFields()
            this.focusElement(
                'form[aria-labelledby="new-claim-notice-title"] [aria-invalid="true"]',
            )
            return
        }
        this.validationSummary.set('')
        this.store.register(request)
    }

    protected registerAnother(): void {
        this.resetClaimNoticeForm()
        this.store.resetSubmission()
        this.focusElement(`#${FIELD_CONTROL_IDS.placa}`)
    }

    private openPolicy(policyNumber: string | undefined): void {
        this.resetClaimNoticeForm()
        if (!policyNumber) {
            this.title.setTitle('Consultar póliza · Avisos de siniestro')
            return
        }
        const normalizedPolicyNumber = normalizeUppercaseText(policyNumber)
        this.lookupForm.setValue({ policyNumber: normalizedPolicyNumber })
        this.title.setTitle(`Póliza ${normalizedPolicyNumber} · Avisos de siniestro`)
        this.store.load(normalizedPolicyNumber)
    }

    private resetClaimNoticeForm(): void {
        this.claimNoticeForm.reset()
        this.submitted.set(false)
        this.validationSummary.set('')
    }

    private buildRequest(): CreateClaimNoticeRequest | undefined {
        const formValue = this.claimNoticeForm.getRawValue()
        const { tipoDocumento } = formValue.conductor
        if (!isEventType(formValue.tipoEvento) || !isDocumentType(tipoDocumento)) {
            return undefined
        }
        return {
            placa: normalizeUppercaseText(formValue.placa),
            fechaOcurrencia: toOccurredAtPayload(normalizeText(formValue.fechaOcurrencia)),
            tipoEvento: formValue.tipoEvento,
            ciudad: normalizeText(formValue.ciudad),
            descripcion: normalizeText(formValue.descripcion),
            conductor: {
                tipoDocumento,
                numeroDocumento: normalizeUppercaseText(formValue.conductor.numeroDocumento),
                telefono: normalizeText(formValue.conductor.telefono),
            },
        }
    }

    private announceInvalidFields(): void {
        const invalidFieldCount = CLAIM_NOTICE_FIELDS.filter(
            field => this.claimNoticeForm.get(field)?.invalid,
        ).length
        const noun = invalidFieldCount === 1 ? 'campo' : 'campos'
        this.validationSummary.set(
            `No se radicó: revise ${invalidFieldCount} ${noun} marcados con error.`,
        )
    }

    private handleSubmissionOutcome(outcome: SubmissionOutcome): void {
        if (outcome.status === 'registered') {
            return
        }
        if (outcome.status === 'rejected' && isClaimNoticeField(outcome.error.field)) {
            const control = this.claimNoticeForm.get(outcome.error.field)
            control?.setErrors({ server: outcome.error.message })
            control?.markAsTouched()
            this.focusElement(`#${FIELD_CONTROL_IDS[outcome.error.field]}`)
            return
        }
        this.focusElement('#submission-status')
    }

    private focusElement(selector: string): void {
        afterNextRender(
            () => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(),
            { injector: this.injector },
        )
    }
}
