import {
    ChangeDetectionStrategy,
    Component,
    effect,
    ElementRef,
    input,
    output,
    viewChild,
} from '@angular/core'
import { ButtonDirective } from '../../shared/ui/button.directive'

@Component({
    selector: 'app-session-expiry-dialog',
    imports: [ButtonDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <dialog
            #dialog
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="session-expiry-title"
            aria-describedby="session-expiry-description"
            class="m-auto w-full max-w-md rounded-lg border border-border bg-surface p-6 text-text shadow-xl backdrop:bg-text/60"
            (cancel)="onCancel($event)"
        >
            <h2 id="session-expiry-title" class="text-xl font-bold">La sesión está por cerrarse</h2>
            <p id="session-expiry-description" class="mt-2">
                Por inactividad, la sesión se cerrará en menos de un minuto y se perderá lo que no
                haya radicado. Pulse «Seguir trabajando» para continuar.
            </p>
            <p class="mt-2 text-muted" aria-hidden="true">
                Tiempo restante: {{ secondsRemaining() }} s
            </p>
            <div class="mt-6 flex justify-end">
                <button type="button" appButton (click)="continueSession.emit()">
                    Seguir trabajando
                </button>
            </div>
        </dialog>
    `,
})
export class SessionExpiryDialogComponent {
    readonly isOpen = input.required<boolean>()
    readonly secondsRemaining = input.required<number>()
    readonly continueSession = output()

    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog')

    constructor() {
        effect(() => {
            const dialogElement = this.dialog().nativeElement
            if (this.isOpen() && !dialogElement.open) {
                dialogElement.showModal()
            }
            if (!this.isOpen() && dialogElement.open) {
                dialogElement.close()
            }
        })
    }

    protected onCancel(event: Event): void {
        event.preventDefault()
        this.continueSession.emit()
    }
}
