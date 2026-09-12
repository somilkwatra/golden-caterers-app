import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { API_BASE_URL } from '../../core/api-config';
import { downloadMenuPdf, MenuPdfInput } from '../../core/pdf/menu-pdf';
import { formatDateRange } from '../../core/util/format.util';
import { rowAnimation } from '../../core/animations/list-animations';

/** A saved menu record as returned by the backend - same shape as MenuPdfInput plus the
 *  Mongoose-assigned id and automatic createdAt timestamp. */
interface MenuRecord extends MenuPdfInput {
  _id: string;
  createdAt: string;
}

@Component({
  selector: 'app-menu-history',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './menu-history.component.html',
  styleUrl: './menu-history.component.scss',
  animations: [rowAnimation]
})
export class MenuHistoryComponent implements OnInit {
  menus: MenuRecord[] = [];
  loading = true;
  loadError = false;

  /** _id of the card currently showing the "Confirm Delete?" step, if any. */
  confirmingDeleteId: string | null = null;
  /** _id currently mid-delete request - disables that card's delete buttons. */
  deletingId: string | null = null;
  /** _id currently mid-PDF-regeneration - disables that card's download button. */
  regeneratingId: string | null = null;

  private readonly http = inject(HttpClient);

  ngOnInit(): void {
    this.fetchMenus();
  }

  private fetchMenus(): void {
    this.loading = true;
    this.loadError = false;
    this.http.get<MenuRecord[]>(`${API_BASE_URL}/menus`).subscribe({
      next: (menus) => {
        this.menus = menus;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.loadError = true;
      }
    });
  }

  dateRange(menu: MenuRecord): string {
    return formatDateRange(menu.programStartDate, menu.programEndDate);
  }

  mealCount(menu: MenuRecord): number {
    return menu.meals?.length ?? 0;
  }

  itemCount(menu: MenuRecord): number {
    return (menu.meals ?? []).reduce(
      (sum, meal) =>
        sum + (meal.sections ?? []).reduce((sectionSum, section) => sectionSum + (section.items?.length ?? 0), 0),
      0
    );
  }

  createdAtReadable(menu: MenuRecord): string {
    const date = new Date(menu.createdAt);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async redownload(menu: MenuRecord): Promise<void> {
    if (this.regeneratingId) {
      return;
    }
    this.regeneratingId = menu._id;
    try {
      await downloadMenuPdf(menu);
    } finally {
      this.regeneratingId = null;
    }
  }

  requestDelete(id: string): void {
    this.confirmingDeleteId = id;
  }

  cancelDelete(): void {
    this.confirmingDeleteId = null;
  }

  confirmDelete(id: string): void {
    this.deletingId = id;
    this.http.delete(`${API_BASE_URL}/menus/${id}`).subscribe({
      next: () => {
        this.menus = this.menus.filter((menu) => menu._id !== id);
        this.deletingId = null;
        this.confirmingDeleteId = null;
      },
      error: () => {
        this.deletingId = null;
        this.confirmingDeleteId = null;
      }
    });
  }
}
