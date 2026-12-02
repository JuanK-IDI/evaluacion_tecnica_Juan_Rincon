import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type BadgeVariant = 'neutral' | 'success' | 'warning'

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
    neutral: 'border-border-strong bg-background text-text',
    success: 'border-success bg-success-surface text-success-text',
    warning: 'border-warning bg-warning-surface text-warning-text',
}

@Component({
    selector: 'app-badge',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<span [class]="classes()"><ng-content /></span>`,
})
export class BadgeComponent {
    readonly variant = input<BadgeVariant>('neutral')

    protected readonly classes = computed(
        () =>
            `inline-flex items-center rounded-full border px-2 py-0.5 text-sm font-semibold ${VARIANT_CLASSES[this.variant()]}`,
    )
}
