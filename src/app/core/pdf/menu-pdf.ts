import { BUSINESS_INFO } from '../business-info';
import { ensurePdfFontsRegistered, pdfMake } from './pdf-fonts';
import { loadImageAsDataUrl } from './asset-loader';
import { formatDateRange, formatDateReadable, formatInr, sanitizeFilenamePart } from '../util/format.util';

/** A named (or unnamed/"loose") group of items within a meal. A section with an empty
 *  name is treated as the implicit loose-items bucket for that meal. */
export interface MenuPdfSection {
  name: string;
  items: string[];
}

export interface MenuPdfMeal {
  name: string;
  persons: number | null;
  price: number | null;
  date: string | null;
  sections: MenuPdfSection[];
}

/** Plain data shape for building/downloading a menu PDF - works whether the data comes
 *  live from the Menu Builder form or back from the history API (same shape either way). */
export interface MenuPdfInput {
  customerName: string;
  venue: string;
  programStartDate: string;
  programEndDate?: string | null;
  meals: MenuPdfMeal[];
}

interface MealPdfData {
  name: string;
  persons: number | null;
  price: number | null;
  date: string | null;
  looseItems: string[];
  namedSections: { name: string; items: string[] }[];
}

function buildMealsPdfData(meals: MenuPdfMeal[]): MealPdfData[] {
  return meals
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
        date: meal.date || null,
        looseItems,
        namedSections
      };
    })
    .filter((meal) => meal.looseItems.length > 0 || meal.namedSections.length > 0);
}

/** Builds the pdfmake docDefinition for a menu PDF. Exact layout/content preserved from
 *  the original inline implementation in MenuBuilderComponent.downloadMenuPdf(). */
export function buildMenuDocDefinition(data: MenuPdfInput, logoDataUrl: string): object {
  const { customerName, venue, programStartDate, programEndDate } = data;

  const mealsData = buildMealsPdfData(data.meals ?? []);
  const pricedMeals = mealsData.filter((meal) => (meal.price ?? 0) > 0);
  const totalPrice = pricedMeals.reduce((sum, meal) => sum + (meal.price ?? 0), 0);

  const gold = '#d4af37';
  const goldDim = '#8a6d1f';

  const ornamentRule = () => ({
    columns: [
      { width: '*', canvas: [{ type: 'line', x1: 0, y1: 6, x2: 210, y2: 6, lineWidth: 1, lineColor: gold }] },
      {
        width: 'auto',
        canvas: [
          {
            type: 'polyline',
            closePath: true,
            lineWidth: 1,
            lineColor: gold,
            color: gold,
            points: [
              { x: 6, y: 0 },
              { x: 12, y: 6 },
              { x: 6, y: 12 },
              { x: 0, y: 6 }
            ]
          }
        ],
        margin: [6, 0, 6, 0]
      },
      { width: '*', canvas: [{ type: 'line', x1: 0, y1: 6, x2: 210, y2: 6, lineWidth: 1, lineColor: gold }] }
    ]
  });

  const mealHeader = (meal: MealPdfData) => {
    const dateSuffix = meal.date ? ` — ${formatDateReadable(meal.date)}` : '';
    const personsSuffix = meal.persons ? ` — ${meal.persons} Persons` : '';
    return {
      table: {
        widths: ['*'],
        body: [
          [
            {
              text: `${meal.name.toUpperCase()}${dateSuffix}${personsSuffix}`,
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
    ul: items,
    fontSize: 10.5,
    markerColor: gold,
    margin: [marginLeft, 2, 0, 4]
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

  return {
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
            text: `· ${BUSINESS_INFO.tagline} ·`,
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
          { text: [{ text: 'DATE: ', bold: true, color: goldDim }, formatDateRange(programStartDate, programEndDate)], fontSize: 10.5, margin: [0, 0, 0, 3] },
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
}

/** Handles font registration, logo loading, doc building and the actual browser download
 *  for a menu PDF - shared by both the Menu Builder (live form data) and the History page
 *  (data loaded back from the API). */
export async function downloadMenuPdf(data: MenuPdfInput): Promise<void> {
  ensurePdfFontsRegistered();
  const logoDataUrl = await loadImageAsDataUrl('assets/logo.jpg');
  const docDefinition = buildMenuDocDefinition(data, logoDataUrl);
  const filename = `Menu-${sanitizeFilenamePart(data.customerName)}-${sanitizeFilenamePart(data.programStartDate)}.pdf`;
  await pdfMake.createPdf(docDefinition as any).download(filename);
}
