import { ChangeDetectionStrategy, Component, input } from '@angular/core'

@Component({
    selector: 'app-form-field',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'flex flex-col gap-1' },
    template: `
        <label [for]="controlId()" class="font-semibold">{{ label() }}</label>
        @if (hint()) {
            <p [id]="controlId() + '-hint'" class="text-sm text-muted">{{ hint() }}</p>
        }
        <ng-content />
        @if (error()) {
            <p [id]="controlId() + '-error'" class="text-sm font-semibold text-danger">
                Error: {{ error() }}
            </p>
        }
    `,
})
export class FormFieldComponent {
    readonly label = input.required<string>()
    readonly controlId = input.required<string>()
    readonly hint = input<string>()
    readonly error = input<string>()
}
