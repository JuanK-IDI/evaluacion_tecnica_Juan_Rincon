import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { BadgeComponent, BadgeVariant } from '../../../shared/ui/badge.component'
import { Policy, PolicyStatus, VEHICLE_CLASS_LABELS } from '../claim-notices.models'

const POLICY_STATUS_LABELS: Readonly<Record<PolicyStatus, string>> = {
    ACTIVA: 'Activa',
    VENCIDA: 'Vencida',
}

const POLICY_STATUS_VARIANTS: Readonly<Record<PolicyStatus, BadgeVariant>> = {
    ACTIVA: 'success',
    VENCIDA: 'neutral',
}

@Component({
    selector: 'app-policy-summary',
    imports: [BadgeComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <dl class="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
                <dt class="text-sm text-muted">Número de póliza</dt>
                <dd class="font-semibold">{{ policy().numero }}</dd>
            </div>
            <div>
                <dt class="text-sm text-muted">Tomador</dt>
                <dd class="font-semibold">{{ policy().tomador }}</dd>
            </div>
            <div>
                <dt class="text-sm text-muted">Estado</dt>
                <dd>
                    <app-badge [variant]="statusVariant()">{{ statusLabel() }}</app-badge>
                </dd>
            </div>
            <div>
                <dt class="text-sm text-muted">Placa</dt>
                <dd class="font-mono text-lg font-semibold">{{ policy().placa }}</dd>
            </div>
            <div>
                <dt class="text-sm text-muted">Clase de vehículo</dt>
                <dd class="font-semibold">{{ vehicleClassLabel() }}</dd>
            </div>
            <div>
                <dt class="text-sm text-muted">Vigencia (hora de Colombia)</dt>
                <dd class="font-semibold">
                    {{ policy().vigenciaDesde }} 00:00 a {{ policy().vigenciaHasta }} 24:00
                </dd>
            </div>
        </dl>
    `,
})
export class PolicySummaryComponent {
    readonly policy = input.required<Policy>()

    protected readonly vehicleClassLabel = computed(() => VEHICLE_CLASS_LABELS[this.policy().clase])
    protected readonly statusLabel = computed(() => POLICY_STATUS_LABELS[this.policy().estado])
    protected readonly statusVariant = computed(() => POLICY_STATUS_VARIANTS[this.policy().estado])
}
