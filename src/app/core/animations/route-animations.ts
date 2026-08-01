import { animate, query, style, transition, trigger } from '@angular/animations';

/**
 * Fade + slide-up transition applied to the routed component whenever the
 * active route changes. Only animates the incoming view (kept simple and
 * layout-safe - no absolute positioning tricks that could collapse height).
 */
export const routeAnimations = trigger('routeAnimations', [
  transition('* => *', [
    query(':enter', [style({ opacity: 0, transform: 'translateY(16px)' })], { optional: true }),
    query(
      ':enter',
      [animate('280ms cubic-bezier(0.22, 1, 0.36, 1)', style({ opacity: 1, transform: 'translateY(0)' }))],
      { optional: true }
    )
  ])
]);
