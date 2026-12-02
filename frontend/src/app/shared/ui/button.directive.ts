import { computed, Directive, input } from '@angular/core'

export type ButtonVariant = 'primary' | 'secondary'

const BASE_CLASSES =
    'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold motion-safe:transition-colors disabled:cursor-not-allowed disabled:opacity-60'

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
    primary: 'bg-primary text-on-primary hover:bg-primary-strong',
    secondary: 'border border-border-strong bg-surface text-text hover:bg-background',
}

@Directive({
    selector: '[appButton]',
    host: { '[class]': 'classes()' },
})
export class ButtonDirective {
    readonly appButton = input<ButtonVariant | ''>('')

    protected readonly classes = computed(
        () => `${BASE_CLASSES} ${VARIANT_CLASSES[this.appButton() || 'primary']}`,
    )
}
