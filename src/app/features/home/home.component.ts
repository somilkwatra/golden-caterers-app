import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BUSINESS_INFO } from '../../core/business-info';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  readonly business = BUSINESS_INFO;

  readonly navCards = [
    {
      title: 'Menu Builder',
      description:
        'Pick dishes for a function or event across welcome drinks, snacks, chaat, main course, breads and sweets, then download a clean menu confirmation PDF.',
      icon: '🍽️',
      link: '/menu',
      cta: 'Build a Menu'
    },
    {
      title: 'Invoice Generator',
      description:
        'Create a client-ready invoice with line items, an auto-computed total and a scannable UPI QR code, then download it as a PDF.',
      icon: '🧾',
      link: '/invoice',
      cta: 'Create an Invoice'
    }
  ];
}
