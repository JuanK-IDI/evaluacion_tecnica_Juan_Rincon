import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { SessionClosedComponent } from './core/session/session-closed.component'
import { SessionExpiryDialogComponent } from './core/session/session-expiry-dialog.component'
import { SessionService } from './core/session/session.service'

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, SessionClosedComponent, SessionExpiryDialogComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './app.html',
})
export class App {
    protected readonly session = inject(SessionService)

    constructor() {
        this.session.start()
    }
}
