import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MenuCategory } from '../../core/menu.model';
import { API_BASE_URL } from '../../core/api-config';
import { downloadMenuPdf as generateMenuPdf, MenuPdfInput } from '../../core/pdf/menu-pdf';
import { chipAnimation, rowAnimation } from '../../core/animations/list-animations';

/** A named (or unnamed/"loose") group of items within a meal. Section index 0 on every
 *  meal is the implicit loose-items bucket (empty name) and is never removable; any
 *  additional sections are explicitly named by the user via "+ Add Section". */
type SectionGroup = FormGroup<{
  name: FormControl<string>;
  items: FormControl<string[]>;
}>;

type MealGroup = FormGroup<{
  name: FormControl<string>;
  persons: FormControl<number | null>;
  price: FormControl<number | null>;
  date: FormControl<string | null>;
  sections: FormArray<SectionGroup>;
}>;

/** Quick-add presets for common meal names; still fully editable/renamable afterward. */
const MEAL_PRESETS = ['Breakfast', 'Lunch', 'Hi-Tea', 'Dinner'];

@Component({
  selector: 'app-menu-builder',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './menu-builder.component.html',
  styleUrl: './menu-builder.component.scss',
  animations: [rowAnimation, chipAnimation]
})
export class MenuBuilderComponent implements OnInit {
  readonly mealPresets = MEAL_PRESETS;

  categories: MenuCategory[] = [];
  loading = true;
  loadError = false;
  generating = false;

  /** Result of the best-effort "save to history" POST that follows a successful PDF
   *  download - null until a download has been attempted. A save failure (e.g. backend
   *  not running, no DB configured yet) is expected and must never block/alarm the user. */
  saveStatus: 'saved' | 'offline' | null = null;

  /** Key of the currently open per-row suggestions dropdown, formatted "mealIndex:sectionIndex". */
  openSuggestionsFor: string | null = null;

  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    customerName: ['', Validators.required],
    venue: ['', Validators.required],
    programStartDate: ['', Validators.required],
    /** Optional — leave blank for a single-day program. */
    programEndDate: [''],
    meals: this.fb.array<MealGroup>([])
  });

  ngOnInit(): void {
    this.http.get<MenuCategory[]>('assets/menu.json').subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.loadError = true;
      }
    });
  }

  get meals(): FormArray<MealGroup> {
    return this.form.controls.meals;
  }

  sectionsOf(meal: MealGroup): FormArray<SectionGroup> {
    return meal.controls.sections;
  }

  private createSectionGroup(name = ''): SectionGroup {
    return this.fb.nonNullable.group({
      name: [name],
      items: this.fb.nonNullable.control<string[]>([])
    });
  }

  private createMealGroup(name = ''): MealGroup {
    return this.fb.nonNullable.group({
      name: [name],
      persons: this.fb.control<number | null>(null),
      price: this.fb.control<number | null>(null),
      /** Optional — only needed when this meal falls on a different day than the event's main date(s). */
      date: this.fb.control<string | null>(null),
      sections: this.fb.array<SectionGroup>([this.createSectionGroup()])
    });
  }

  addMeal(presetName = ''): void {
    this.meals.push(this.createMealGroup(presetName));
  }

  removeMeal(index: number): void {
    this.meals.removeAt(index);
    this.openSuggestionsFor = null;
  }

  addSection(meal: MealGroup): void {
    this.sectionsOf(meal).push(this.createSectionGroup());
  }

  /** Section 0 is the implicit loose-items bucket on every meal and can't be removed. */
  removeSection(meal: MealGroup, sectionIndex: number): void {
    if (sectionIndex > 0) {
      this.sectionsOf(meal).removeAt(sectionIndex);
    }
    this.openSuggestionsFor = null;
  }

  addItem(section: SectionGroup, rawValue: string): void {
    const value = rawValue.trim();
    if (!value) {
      return;
    }
    section.controls.items.setValue([...section.controls.items.value, value]);
  }

  removeItem(section: SectionGroup, itemIndex: number): void {
    const items = [...section.controls.items.value];
    items.splice(itemIndex, 1);
    section.controls.items.setValue(items);
  }

  suggestionsKey(mealIndex: number, sectionIndex: number): string {
    return `${mealIndex}:${sectionIndex}`;
  }

  toggleSuggestions(key: string): void {
    this.openSuggestionsFor = this.openSuggestionsFor === key ? null : key;
  }

  pickSuggestion(section: SectionGroup, itemName: string): void {
    this.addItem(section, itemName);
  }

  mealItemCount(meal: MealGroup): number {
    return this.sectionsOf(meal).controls.reduce((sum, section) => sum + section.controls.items.value.length, 0);
  }

  get totalItemCount(): number {
    return this.meals.controls.reduce((sum, meal) => sum + this.mealItemCount(meal), 0);
  }

  get canGenerate(): boolean {
    const { customerName, venue, programStartDate } = this.form.controls;
    return customerName.valid && venue.valid && programStartDate.valid && this.totalItemCount > 0 && !this.generating;
  }

  async downloadMenuPdf(): Promise<void> {
    if (!this.canGenerate) {
      return;
    }
    this.generating = true;
    this.saveStatus = null;
    try {
      const { customerName, venue, programStartDate, programEndDate, meals } = this.form.getRawValue();
      const payload: MenuPdfInput = {
        customerName,
        venue,
        programStartDate,
        programEndDate: programEndDate || null,
        meals
      };

      await generateMenuPdf(payload);
      this.saveMenuToHistory(payload);
    } finally {
      this.generating = false;
    }
  }

  /** Best-effort save of the just-downloaded menu to the backend for the History page.
   *  Deliberately fire-and-forget: the PDF has already been handed to the user by the
   *  time this runs, so a failure here (backend not running, no DB configured yet) must
   *  never block or throw - it just downgrades the inline status message. */
  private saveMenuToHistory(payload: MenuPdfInput): void {
    this.http.post(`${API_BASE_URL}/menus`, payload).subscribe({
      next: () => {
        this.saveStatus = 'saved';
      },
      error: () => {
        this.saveStatus = 'offline';
      }
    });
  }
}
