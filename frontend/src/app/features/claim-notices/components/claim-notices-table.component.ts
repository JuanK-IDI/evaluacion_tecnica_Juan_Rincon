import { DatePipe } from '@angular/common'
import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { BadgeComponent } from '../../../shared/ui/badge.component'
import { ClaimNotice, EVENT_TYPE_LABELS } from '../claim-notices.models'

@Component({
    selector: 'app-claim-notices-table',
    imports: [BadgeComponent, DatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div
            class="overflow-x-auto rounded-md border border-border"
            tabindex="0"
            role="region"
            aria-label="Avisos radicados de la póliza, tabla con desplazamiento horizontal"
        >
            <table class="w-full min-w-3xl border-collapse text-left text-sm">
                <caption class="sr-only">
                    Avisos de la póliza, del más reciente al más antiguo por fecha de ocurrencia
                </caption>
                <thead class="bg-background">
                    <tr>
                        <th scope="col" class="p-3 font-semibold">Radicado</th>
                        <th scope="col" class="p-3 font-semibold">Ocurrencia</th>
                        <th scope="col" class="p-3 font-semibold">Aviso</th>
                        <th scope="col" class="p-3 font-semibold">Tipo de evento</th>
                        <th scope="col" class="p-3 font-semibold">Ciudad</th>
                        <th scope="col" class="p-3 font-semibold">Conductor</th>
                        <th scope="col" class="p-3 font-semibold">Extemporáneo</th>
                        <th scope="col" class="p-3 font-semibold">Estado</th>
                    </tr>
                </thead>
                <tbody>
                    @for (claimNotice of claimNotices(); track claimNotice.radicado) {
                        <tr class="border-t border-border">
                            <th scope="row" class="p-3 font-mono font-semibold">
                                {{ claimNotice.radicado }}
                            </th>
                            <td class="p-3">
                                {{
                                    claimNotice.fechaOcurrencia | date: dateFormat : colombiaOffset
                                }}
                            </td>
                            <td class="p-3">
                                {{ claimNotice.fechaAviso | date: dateFormat : colombiaOffset }}
                            </td>
                            <td class="p-3">{{ eventTypeLabels[claimNotice.tipoEvento] }}</td>
                            <td class="p-3">{{ claimNotice.ciudad }}</td>
                            <td class="p-3">
                                {{ claimNotice.conductor.tipoDocumento }}
                                {{ claimNotice.conductor.numeroDocumento }}
                                <br />
                                Tel. {{ claimNotice.conductor.telefono }}
                            </td>
                            <td class="p-3">
                                @if (claimNotice.extemporaneo) {
                                    <app-badge variant="warning">Sí</app-badge>
                                } @else {
                                    <app-badge>No</app-badge>
                                }
                            </td>
                            <td class="p-3">Registrado</td>
                        </tr>
                    }
                </tbody>
            </table>
        </div>
    `,
})
export class ClaimNoticesTableComponent {
    readonly claimNotices = input.required<readonly ClaimNotice[]>()

    protected readonly eventTypeLabels = EVENT_TYPE_LABELS
    protected readonly dateFormat = 'dd/MM/yyyy HH:mm'
    protected readonly colombiaOffset = '-0500'
}
