import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    input,
    output,
    signal,
    viewChild,
} from '@angular/core'
import { AlertComponent } from '../../../shared/ui/alert.component'
import { ButtonDirective } from '../../../shared/ui/button.directive'
import { spellClaimNumber } from '../claim-number-speech'
import { RegisterClaimNoticeResult } from '../claim-notices.models'

@Component({
    selector: 'app-claim-notice-confirmation',
    imports: [AlertComponent, ButtonDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section
            #panel
            tabindex="-1"
            class="rounded-lg border-2 border-success bg-success-surface p-6 text-success-text"
            aria-labelledby="confirmation-title"
            aria-describedby="confirmation-claim-number-spelled"
        >
            <h3 id="confirmation-title" class="text-lg font-bold">{{ title() }}</h3>
            <p class="mt-2">Radicado para leer al asegurado:</p>
            <p
                class="mt-1 font-mono text-3xl font-bold tracking-widest break-all sm:text-4xl"
                aria-hidden="true"
            >
                {{ result().claimNotice.radicado }}
            </p>
            <p id="confirmation-claim-number-spelled" class="sr-only">
                Radicado {{ spelledClaimNumber() }}
            </p>
            @if (result().claimNotice.extemporaneo) {
                <app-alert class="mt-4 block" variant="warning" heading="Aviso extemporáneo">
                    Se dio después de los 3 días siguientes a la ocurrencia. No impide el trámite;
                    lo evalúa el analista de indemnizaciones.
                </app-alert>
            }
            <div class="mt-6 flex flex-wrap gap-3">
                <button type="button" appButton="secondary" (click)="copyClaimNumber()">
                    Copiar radicado
                </button>
                <button type="button" appButton (click)="registerAnother.emit()">
                    Registrar otro aviso
                </button>
            </div>
            <p class="mt-2 text-sm" aria-live="polite">{{ copyStatus() }}</p>
        </section>
    `,
})
export class ClaimNoticeConfirmationComponent {
    readonly result = input.required<RegisterClaimNoticeResult>()
    readonly registerAnother = output()

    private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel')

    protected readonly copyStatus = signal('')
    protected readonly title = computed(() =>
        this.result().isReplay ? 'Este evento ya estaba radicado' : 'Aviso radicado',
    )
    protected readonly spelledClaimNumber = computed(() =>
        spellClaimNumber(this.result().claimNotice.radicado),
    )

    constructor() {
        afterNextRender(() => this.panel().nativeElement.focus())
    }

    protected async copyClaimNumber(): Promise<void> {
        try {
            await navigator.clipboard.writeText(this.result().claimNotice.radicado)
            this.copyStatus.set('Radicado copiado.')
        } catch {
            this.copyStatus.set('No se pudo copiar; léalo en pantalla.')
        }
    }
}
