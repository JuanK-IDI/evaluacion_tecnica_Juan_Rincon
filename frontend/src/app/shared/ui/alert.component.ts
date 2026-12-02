import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger'

const VARIANT_CLASSES: Record<AlertVariant, string> = {
    info: 'border-primary bg-info-surface text-info-text',
    success: 'border-success bg-success-surface text-success-text',
    warning: 'border-warning bg-warning-surface text-warning-text',
    danger: 'border-danger bg-danger-surface text-danger-text',
}

@Component({
    selector: 'app-alert',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div [class]="classes()">
            @if (heading()) {
                <p class="font-bold">{{ heading() }}</p>
            }
            <ng-content />
        </div>
    `,
})
export class AlertComponent {
    readonly variant = input<AlertVariant>('info')
    readonly heading = input<string>()

    protected readonly classes = computed(
        () => `rounded-md border-l-4 p-4 ${VARIANT_CLASSES[this.variant()]}`,
    )
}
