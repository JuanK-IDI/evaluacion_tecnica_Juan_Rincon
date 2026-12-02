import { Directive } from '@angular/core'

@Directive({
    selector: '[appFormControl]',
    host: {
        class: 'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-text aria-[invalid=true]:border-2 aria-[invalid=true]:border-danger',
    },
})
export class FormControlDirective {}
