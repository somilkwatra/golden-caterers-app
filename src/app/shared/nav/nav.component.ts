import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BUSINESS_INFO } from '../../core/business-info';

@Component({
  selector: 'app-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './nav.component.html',
  styleUrl: './nav.component.scss'
})
export class NavComponent {
  readonly business = BUSINESS_INFO;
  menuOpen = false;

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }
}
