import { animate, style, transition, trigger } from '@angular/animations';

/** Enter/leave animation for dynamically added/removed rows (e.g. invoice line items). */
export const rowAnimation = trigger('rowAnimation', [
  transition(':enter', [
    style({ opacity: 0, transform: 'translateX(-10px)' }),
    animate('200ms cubic-bezier(0.22, 1, 0.36, 1)', style({ opacity: 1, transform: 'translateX(0)' }))
  ]),
  transition(':leave', [
    animate('160ms ease-in', style({ opacity: 0, transform: 'translateX(10px)' }))
  ])
]);

/** Enter/leave animation for small dynamically added/removed elements (e.g. item chips). */
export const chipAnimation = trigger('chipAnimation', [
  transition(':enter', [
    style({ opacity: 0, transform: 'scale(0.85)' }),
    animate('160ms cubic-bezier(0.22, 1, 0.36, 1)', style({ opacity: 1, transform: 'scale(1)' }))
  ]),
  transition(':leave', [
    animate('120ms ease-in', style({ opacity: 0, transform: 'scale(0.85)' }))
  ])
]);
