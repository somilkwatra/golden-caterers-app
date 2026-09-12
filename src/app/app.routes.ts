import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
    data: { animation: 'Home' }
  },
  {
    path: 'menu',
    loadComponent: () =>
      import('./features/menu-builder/menu-builder.component').then((m) => m.MenuBuilderComponent),
    data: { animation: 'Menu' }
  },
  {
    path: 'invoice',
    loadComponent: () =>
      import('./features/invoice-generator/invoice-generator.component').then(
        (m) => m.InvoiceGeneratorComponent
      ),
    data: { animation: 'Invoice' }
  },
  {
    path: 'history',
    loadComponent: () =>
      import('./features/menu-history/menu-history.component').then((m) => m.MenuHistoryComponent),
    data: { animation: 'History' }
  },
  { path: '**', redirectTo: '' }
];
