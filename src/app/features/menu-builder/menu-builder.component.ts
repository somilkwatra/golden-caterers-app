import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MenuCategory } from '../../core/menu.model';
import { BUSINESS_INFO } from '../../core/business-info';
import { ensurePdfFontsRegistered, pdfMake } from '../../core/pdf/pdf-fonts';
import { loadImageAsDataUrl } from '../../core/pdf/asset-loader';
import { formatDateReadable, formatInr, sanitizeFilenamePart } from '../../core/util/format.util';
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
  sections: FormArray<SectionGroup>;
}>;

interface MealPdfData {
  name: string;
  persons: number | null;
  price: number | null;
  looseItems: string[];
  namedSections: { name: string; items: string[] }[];
}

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

  /** Key of the currently open per-row suggestions dropdown, formatted "mealIndex:sectionIndex". */
  openSuggestionsFor: string | null = null;

  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    customerName: ['', Validators.required],
    venue: ['', Validators.required],
    programDate: ['', Validators.required],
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
    const { customerName, venue, programDate } = this.form.controls;
    return customerName.valid && venue.valid && programDate.valid && this.totalItemCount > 0 && !this.generating;
  }

  private buildMealsPdfData(): MealPdfData[] {
    const raw = this.form.getRawValue();
    return raw.meals
      .map((meal): MealPdfData => {
        const sections = meal.sections ?? [];
        const looseItems = sections
          .filter((section) => !section.name?.trim())
          .flatMap((section) => section.items ?? [])
          .filter((item) => item.trim().length > 0);
        const namedSections = sections
          .filter((section) => !!section.name?.trim())
          .map((section) => ({
            name: section.name.trim(),
            items: (section.items ?? []).filter((item) => item.trim().length > 0)
          }))
          .filter((section) => section.items.length > 0);

        return {
          name: (meal.name || '').trim() || 'Menu',
          persons: meal.persons ?? null,
          price: meal.price ?? null,
          looseItems,
          namedSections
        };
      })
      .filter((meal) => meal.looseItems.length > 0 || meal.namedSections.length > 0);
  }

  async downloadMenuPdf(): Promise<void> {
    if (!this.canGenerate) {
      return;
    }
    this.generating = true;
    try {
      ensurePdfFontsRegistered();
      const logoDataUrl = await loadImageAsDataUrl('assets/logo.jpg');
      const { customerName, venue, programDate } = this.form.getRawValue();

      const mealsData = this.buildMealsPdfData();
      const pricedMeals = mealsData.filter((meal) => (meal.price ?? 0) > 0);
      const totalPrice = pricedMeals.reduce((sum, meal) => sum + (meal.price ?? 0), 0);

      const gold = '#d4af37';
      const goldDim = '#8a6d1f';

      const ornamentRule = () => ({
        columns: [
          { width: '*', canvas: [{ type: 'line', x1: 0, y1: 3, x2: 210, y2: 3, lineWidth: 1, lineColor: gold }] },
          { width: 'auto', text: '✦', color: gold, fontSize: 11, margin: [6, -4, 6, 0] },
          { width: '*', canvas: [{ type: 'line', x1: 0, y1: 3, x2: 210, y2: 3, lineWidth: 1, lineColor: gold }] }
        ]
      });

      const mealHeader = (meal: MealPdfData) => {
        const personsSuffix = meal.persons ? ` — ${meal.persons} Persons` : '';
        return {
          table: {
            widths: ['*'],
            body: [
              [
                {
                  text: `${meal.name.toUpperCase()}${personsSuffix}`,
                  color: '#f1d488',
                  fillColor: '#141212',
                  bold: true,
                  fontSize: 12,
                  margin: [10, 6, 10, 6]
                }
              ]
            ]
          },
          layout: 'noBorders',
          margin: [0, 16, 0, 6]
        };
      };

      const bulletList = (items: string[], marginLeft: number) => ({
        stack: items.map((item) => ({ text: `✦ ${item}`, fontSize: 10.5, margin: [0, 1, 0, 1] })),
        margin: [marginLeft, 0, 0, 4]
      });

      const sectionHeader = (name: string) => ({
        text: name,
        italics: true,
        bold: true,
        fontSize: 10.5,
        color: goldDim,
        margin: [16, 6, 0, 2]
      });

      const mealContent = mealsData.flatMap((meal) => {
        const blocks: unknown[] = [mealHeader(meal)];
        if (meal.looseItems.length > 0) {
          blocks.push(bulletList(meal.looseItems, 12));
        }
        for (const section of meal.namedSections) {
          blocks.push(sectionHeader(section.name));
          blocks.push(bulletList(section.items, 24));
        }
        return blocks;
      });

      const pricingContent: unknown[] =
        pricedMeals.length > 0
          ? [
              {
                canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: gold }],
                margin: [0, 18, 0, 10]
              },
              { text: 'PRICING', bold: true, fontSize: 13, color: gold, margin: [0, 0, 0, 8] },
              ...pricedMeals.map((meal) => ({
                columns: [
                  { text: `${meal.name}:`, fontSize: 10.5, bold: true },
                  { text: formatInr(meal.price ?? 0), fontSize: 10.5, alignment: 'right' }
                ],
                margin: [0, 2, 0, 2]
              })),
              {
                columns: [
                  { text: 'Total:', bold: true, fontSize: 12.5, color: gold },
                  { text: formatInr(totalPrice), bold: true, fontSize: 12.5, alignment: 'right', color: gold }
                ],
                margin: [0, 8, 0, 0]
              }
            ]
          : [];

      const docDefinition = {
        pageSize: 'A4',
        pageMargins: [40, 40, 40, 70],
        content: [
          {
            stack: [
              ornamentRule(),
              { image: logoDataUrl, width: 46, alignment: 'center', margin: [0, 8, 0, 6] },
              {
                text: BUSINESS_INFO.name.toUpperCase(),
                fontSize: 20,
                bold: true,
                color: gold,
                alignment: 'center',
                margin: [0, 0, 0, 2]
              },
              {
                text: `✦ ${BUSINESS_INFO.tagline} ✦`,
                fontSize: 9.5,
                italics: true,
                color: goldDim,
                alignment: 'center',
                margin: [0, 0, 0, 6]
              },
              {
                text: `Contact: ${BUSINESS_INFO.phones.join(' | ')}`,
                fontSize: 8.5,
                alignment: 'center',
                color: '#666666',
                margin: [0, 0, 0, 6]
              },
              ornamentRule()
            ],
            margin: [0, 0, 0, 14]
          },
          {
            stack: [
              { text: [{ text: 'DATE: ', bold: true, color: goldDim }, formatDateReadable(programDate)], fontSize: 10.5, margin: [0, 0, 0, 3] },
              { text: [{ text: 'VENUE: ', bold: true, color: goldDim }, venue], fontSize: 10.5, margin: [0, 0, 0, 3] },
              { text: [{ text: 'HOST: ', bold: true, color: goldDim }, customerName], fontSize: 10.5 }
            ]
          },
          {
            canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.75, lineColor: gold }],
            margin: [0, 10, 0, 2]
          },
          ...mealContent,
          ...pricingContent
        ],
        footer: () => ({
          stack: [
            ornamentRule(),
            { text: BUSINESS_INFO.name, bold: true, fontSize: 9, color: goldDim, alignment: 'center', margin: [0, 2, 0, 1] },
            { text: BUSINESS_INFO.phones.join('   |   '), fontSize: 8, alignment: 'center', color: '#777777' },
            { text: `"${BUSINESS_INFO.tagline}"`, fontSize: 8, italics: true, alignment: 'center', color: goldDim, margin: [0, 1, 0, 0] }
          ],
          margin: [40, 8, 40, 16]
        })
      };

      const filename = `Menu-${sanitizeFilenamePart(customerName)}-${sanitizeFilenamePart(programDate)}.pdf`;
      await pdfMake.createPdf(docDefinition as any).download(filename);
    } finally {
      this.generating = false;
    }
  }
}
