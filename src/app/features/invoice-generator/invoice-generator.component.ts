import { Component, OnInit, inject } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import QRCode from 'qrcode';
import { BUSINESS_INFO } from '../../core/business-info';
import { ensurePdfFontsRegistered, pdfMake } from '../../core/pdf/pdf-fonts';
import { loadImageAsDataUrl } from '../../core/pdf/asset-loader';
import { formatDateReadable, formatInr, sanitizeFilenamePart, todayIso } from '../../core/util/format.util';
import { rowAnimation } from '../../core/animations/list-animations';

@Component({
  selector: 'app-invoice-generator',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './invoice-generator.component.html',
  styleUrl: './invoice-generator.component.scss',
  animations: [rowAnimation]
})
export class InvoiceGeneratorComponent implements OnInit {
  readonly business = BUSINESS_INFO;
  generating = false;

  /** The month-scoped invoice-sequence value that will be persisted on successful download. */
  private pendingSeq = 1;
  private seqStorageKey = '';

  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    invoiceNumber: ['', Validators.required],
    invoiceDate: [todayIso(), Validators.required],
    billedToName: ['', Validators.required],
    billedToAddress: [''],
    billedToPhone: [''],
    items: this.fb.array([this.createItemGroup()])
  });

  ngOnInit(): void {
    this.form.controls.invoiceNumber.setValue(this.suggestInvoiceNumber());
  }

  get items(): FormArray {
    return this.form.controls.items;
  }

  private createItemGroup() {
    return this.fb.nonNullable.group({
      description: [''],
      amount: [null as number | null]
    });
  }

  addItem(): void {
    this.items.push(this.createItemGroup());
  }

  removeItem(index: number): void {
    if (this.items.length > 1) {
      this.items.removeAt(index);
    } else {
      this.items.at(0).reset({ description: '', amount: null });
    }
  }

  private suggestInvoiceNumber(): string {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    this.seqStorageKey = `gc_invoice_seq_${monthKey}`;
    const storedSeq = Number(localStorage.getItem(this.seqStorageKey) ?? '0') || 0;
    this.pendingSeq = storedSeq + 1;
    const monthAbbr = now.toLocaleString('en-US', { month: 'short' });
    return `${monthAbbr} ${String(this.pendingSeq).padStart(3, '0')}`;
  }

  get total(): number {
    return this.items.controls.reduce((sum, control) => {
      const amount = Number(control.get('amount')?.value ?? 0);
      return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0);
  }

  get formattedTotal(): string {
    return formatInr(this.total);
  }

  get canGenerate(): boolean {
    const billedToNameValid = this.form.controls.billedToName.valid;
    const hasValidItem = this.items.controls.some((control) => {
      const description = String(control.get('description')?.value ?? '').trim();
      const amount = Number(control.get('amount')?.value ?? 0);
      return description.length > 0 && amount > 0;
    });
    return billedToNameValid && hasValidItem && !this.generating;
  }

  async downloadInvoicePdf(): Promise<void> {
    if (!this.canGenerate) {
      return;
    }
    this.generating = true;
    try {
      ensurePdfFontsRegistered();
      const logoDataUrl = await loadImageAsDataUrl('assets/logo.jpg');

      const { invoiceNumber, invoiceDate, billedToName, billedToAddress, billedToPhone } = this.form.getRawValue();
      const lineItems = this.items.controls
        .map((control) => ({
          description: String(control.get('description')?.value ?? '').trim(),
          amount: Number(control.get('amount')?.value ?? 0)
        }))
        .filter((item) => item.description.length > 0 && item.amount > 0);

      const total = this.total;
      const upiString = `upi://pay?pa=${BUSINESS_INFO.upiId}&pn=${encodeURIComponent(
        BUSINESS_INFO.upiPayeeName
      )}&am=${total.toFixed(2)}&cu=INR`;
      const qrDataUrl = await QRCode.toDataURL(upiString);

      const purple = '#6a3fc9';
      const lavender = '#f2eefb';

      const billedByStack = [
        { text: 'Billed By', bold: true, color: purple, margin: [0, 0, 0, 4] },
        { text: BUSINESS_INFO.name, bold: true, fontSize: 10.5 },
        ...BUSINESS_INFO.addressLines.map((line) => ({ text: line, fontSize: 9.5 })),
        { text: BUSINESS_INFO.phones[0], fontSize: 9.5, margin: [0, 3, 0, 0] }
      ];

      const billedToStack = [
        { text: 'Billed To', bold: true, color: purple, margin: [0, 0, 0, 4] },
        { text: billedToName, bold: true, fontSize: 10.5 },
        ...(billedToAddress
          ? billedToAddress
              .split('\n')
              .filter((l) => l.trim().length > 0)
              .map((line) => ({ text: line, fontSize: 9.5 }))
          : []),
        ...(billedToPhone ? [{ text: billedToPhone, fontSize: 9.5, margin: [0, 3, 0, 0] }] : [])
      ];

      const tableBody = [
        [
          { text: '#', color: '#ffffff', fillColor: purple, bold: true, fontSize: 9.5 },
          { text: 'Item', color: '#ffffff', fillColor: purple, bold: true, fontSize: 9.5 },
          { text: 'Amount', color: '#ffffff', fillColor: purple, bold: true, fontSize: 9.5, alignment: 'right' }
        ],
        ...lineItems.map((item, index) => [
          { text: String(index + 1), fontSize: 9.5 },
          { text: item.description, fontSize: 9.5 },
          { text: formatInr(item.amount), fontSize: 9.5, alignment: 'right' }
        ])
      ];

      const docDefinition = {
        pageSize: 'A4',
        pageMargins: [40, 40, 40, 60],
        content: [
          {
            columns: [
              {
                width: '*',
                stack: [
                  { text: 'Invoice', fontSize: 26, bold: true, color: purple },
                  {
                    text: [{ text: 'Invoice No: ', bold: true }, invoiceNumber],
                    fontSize: 10,
                    margin: [0, 10, 0, 2]
                  },
                  { text: [{ text: 'Invoice Date: ', bold: true }, formatDateReadable(invoiceDate)], fontSize: 10 }
                ]
              },
              { image: logoDataUrl, width: 64, alignment: 'right' }
            ]
          },
          {
            columns: [
              {
                width: '*',
                table: { widths: ['*'], body: [[{ stack: billedByStack, fillColor: lavender, margin: [10, 10, 10, 10] }]] },
                layout: 'noBorders'
              },
              { width: 14, text: '' },
              {
                width: '*',
                table: { widths: ['*'], body: [[{ stack: billedToStack, fillColor: lavender, margin: [10, 10, 10, 10] }]] },
                layout: 'noBorders'
              }
            ],
            margin: [0, 22, 0, 22]
          },
          {
            table: { headerRows: 1, widths: [28, '*', 80], body: tableBody },
            layout: {
              hLineWidth: () => 0.5,
              vLineWidth: () => 0,
              hLineColor: () => '#e0d9f2',
              paddingLeft: () => 8,
              paddingRight: () => 8,
              paddingTop: () => 6,
              paddingBottom: () => 6
            }
          },
          {
            columns: [
              {
                width: '*',
                stack: [
                  { text: 'Scan to pay via UPI', bold: true, fontSize: 10, margin: [0, 18, 0, 8] },
                  { image: qrDataUrl, width: 88 },
                  { text: BUSINESS_INFO.upiId, fontSize: 9.5, margin: [0, 6, 0, 2] },
                  {
                    text: 'Maximum of 1 lakh can be transferred via UPI in a single day',
                    fontSize: 7.5,
                    italics: true,
                    color: '#777777',
                    margin: [0, 2, 0, 0]
                  }
                ]
              },
              {
                width: '*',
                stack: [
                  { text: 'Total (INR)', bold: true, alignment: 'right', fontSize: 10.5, margin: [0, 18, 0, 6] },
                  { text: formatInr(total), bold: true, fontSize: 18, alignment: 'right', color: purple }
                ]
              }
            ]
          }
        ],
        footer: () => ({
          text: 'This is an electronically generated document, no signature is required.',
          alignment: 'center',
          fontSize: 8,
          color: '#888888',
          margin: [40, 12, 40, 12]
        })
      };

      const filename = `Invoice-${sanitizeFilenamePart(invoiceNumber)}-${sanitizeFilenamePart(billedToName)}.pdf`;
      await pdfMake.createPdf(docDefinition as any).download(filename);

      if (this.seqStorageKey) {
        localStorage.setItem(this.seqStorageKey, String(this.pendingSeq));
      }
    } finally {
      this.generating = false;
    }
  }
}
