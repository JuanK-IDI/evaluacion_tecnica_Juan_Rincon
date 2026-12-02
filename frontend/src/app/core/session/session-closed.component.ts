import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    output,
    viewChild,
} from '@angular/core'
import { ButtonDirective } from '../../shared/ui/button.directive'

@Component({
    selector: 'app-session-closed',
    imports: [ButtonDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section
            class="mx-auto mt-12 max-w-lg rounded-lg border border-border bg-surface p-6"
            aria-labelledby="session-closed-title"
        >
            <h1 id="session-closed-title" #title tabindex="-1" class="text-2xl font-bold">
                Sesión cerrada por inactividad
            </h1>
            <p class="mt-2">
                Pasaron 5 minutos sin actividad. Por seguridad, se borraron de la pantalla los datos
                de la póliza y del formulario.
            </p>
            <div class="mt-6">
                <button type="button" appButton (click)="restartSession.emit()">
                    Iniciar sesión de nuevo
                </button>
            </div>
        </section>
    `,
})
export class SessionClosedComponent {
    readonly restartSession = output()

    private readonly title = viewChild.required<ElementRef<HTMLHeadingElement>>('title')

    constructor() {
        afterNextRender(() => this.title().nativeElement.focus())
    }
}
