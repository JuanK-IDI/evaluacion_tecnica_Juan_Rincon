import { Routes } from '@angular/router'

const loadClaimNoticesPage = () =>
    import('./features/claim-notices/claim-notices.page').then(module => module.ClaimNoticesPage)

export const routes: Routes = [
    { path: '', pathMatch: 'full', redirectTo: 'polizas' },
    { path: 'polizas', loadComponent: loadClaimNoticesPage },
    { path: 'polizas/:numero', loadComponent: loadClaimNoticesPage },
    { path: '**', redirectTo: 'polizas' },
]
