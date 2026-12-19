import { Injectable } from '@nestjs/common';
import { type Address, addressText } from '@vritti/api-sdk/address';
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from 'pdf-lib';
import type { SiteRef } from '@/owner-names/owner-name.service';
import type {
  CustomerBillingDetailResponseDto,
  CustomerBillingLineResponseDto,
} from '../dto/response/customer-billing-detail-response.dto';

export interface CustomerBillingPdf {
  buffer: Buffer;
  filename: string;
}

interface Column {
  label: string;
  width: number;
  align: 'left' | 'right';
  value: (line: CustomerBillingLineResponseDto, index: number) => string;
}

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

const BLACK = rgb(0.067, 0.094, 0.153);
const DARK = rgb(0.122, 0.161, 0.216);
const GRAY = rgb(0.42, 0.447, 0.502);
const LIGHT_GRAY = rgb(0.976, 0.98, 0.984);
const BORDER = rgb(0.898, 0.914, 0.922);
const WHITE = rgb(1, 1, 1);

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const ROW_HEIGHT = 20;
const FOOTER_SPACE = 90;

// A tax invoice is the seller site's legal document: both parties' tax registration number, legal name and address,
// place of supply, number and date, and per line the commodity code, quantity, unit, rate, taxable value and each tax
// component with its rate, so it is drawn from the invoice's own snapshots, never from current master data
@Injectable()
export class CustomerBillingDocumentsService {
  // Renders the invoice as an A4 tax invoice PDF named after its number
  async renderPdf(invoice: CustomerBillingDetailResponseDto): Promise<CustomerBillingPdf> {
    return { buffer: await this.buildPdf(invoice), filename: `${invoice.invoiceNumber.replaceAll('/', '-')}.pdf` };
  }

  // Draws the header, the two parties, the invoice details, the lines, the tax summary, the totals and the signature
  private async buildPdf(invoice: CustomerBillingDetailResponseDto): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    const fonts: Fonts = {
      regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
      bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    };
    let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

    // --- HEADER ---
    page.drawText(this.fitText(invoice.sellerLegalName, CONTENT_WIDTH - 180, 18, fonts.bold), {
      x: MARGIN,
      y: 800,
      size: 18,
      font: fonts.bold,
      color: BLACK,
    });
    this.drawRight(
      page,
      invoice.correctsInvoice ? 'CREDIT NOTE' : 'TAX INVOICE',
      PAGE_WIDTH - MARGIN,
      800,
      18,
      fonts.bold,
      DARK,
    );
    this.drawRight(page, invoice.invoiceNumber, PAGE_WIDTH - MARGIN, 780, 10, fonts.regular, GRAY);
    page.drawRectangle({ x: MARGIN, y: 765, width: CONTENT_WIDTH, height: 2, color: DARK });

    // --- PARTIES ---
    const boxWidth = (CONTENT_WIDTH - 12) / 2;
    const sellerLines = this.partyLines(invoice.sellerRegistrationNumber, invoice.sellerAddress, invoice.sellerSite);
    const buyerLines = this.partyLines(invoice.buyerRegistrationNumber, invoice.buyerAddress, invoice.buyerSite);
    const boxHeight = 42 + Math.max(sellerLines.length, buyerLines.length) * 12;
    const boxTop = 752;
    this.drawPartyBox(
      page,
      fonts,
      MARGIN,
      boxTop,
      boxWidth,
      boxHeight,
      'SUPPLIER',
      invoice.sellerLegalName,
      sellerLines,
    );
    this.drawPartyBox(
      page,
      fonts,
      MARGIN + boxWidth + 12,
      boxTop,
      boxWidth,
      boxHeight,
      'RECIPIENT (BILL TO / SHIP TO)',
      invoice.buyerLegalName,
      buyerLines,
    );

    // --- DETAILS ---
    const placeOfSupply = invoice.placeOfSupply
      ? `${invoice.placeOfSupply.name}${invoice.placeOfSupply.regionCode ? ` (${invoice.placeOfSupply.regionCode})` : ''}`
      : '-';
    const details = [
      ...(invoice.correctsInvoice
        ? [
            ['Credit Note No', invoice.invoiceNumber],
            ['Credit Note Date', invoice.invoiceDate],
            ['Against Invoice', `${invoice.correctsInvoice.invoiceNumber} (${invoice.correctsInvoice.invoiceDate})`],
          ]
        : [
            ['Invoice No', invoice.invoiceNumber],
            ['Invoice Date', invoice.invoiceDate],
          ]),
      ...(invoice.payment ? [['Due Date', `${invoice.payment.dueDate} (${invoice.payment.paymentTerm.name})`]] : []),
      ['Place of Supply', placeOfSupply],
      ['Amounts in', invoice.currencyCode],
    ];
    let y = boxTop - boxHeight - 18;
    const detailWidth = CONTENT_WIDTH / details.length;
    details.forEach(([label, value], index) => {
      const x = MARGIN + index * detailWidth;
      page.drawText(label.toUpperCase(), { x, y, size: 7, font: fonts.bold, color: GRAY });
      page.drawText(this.fitText(value, detailWidth - 8, 9, fonts.regular), {
        x,
        y: y - 12,
        size: 9,
        font: fonts.regular,
        color: BLACK,
      });
    });
    y -= 30;

    // --- LINES ---
    const columns = this.lineColumns(invoice);
    y = this.drawTableHeader(page, fonts, columns, y);
    for (const [index, line] of invoice.lines.entries()) {
      if (y - ROW_HEIGHT < FOOTER_SPACE) {
        page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = this.drawTableHeader(page, fonts, columns, PAGE_HEIGHT - MARGIN);
      }
      if (index % 2 === 1) {
        page.drawRectangle({
          x: MARGIN,
          y: y - ROW_HEIGHT,
          width: CONTENT_WIDTH,
          height: ROW_HEIGHT,
          color: LIGHT_GRAY,
        });
      }
      this.drawRow(page, fonts.regular, columns, y, (column) => column.value(line, index));
      y -= ROW_HEIGHT;
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: MARGIN + CONTENT_WIDTH, y },
        thickness: 0.5,
        color: BORDER,
      });
    }

    // --- TAX SUMMARY AND TOTALS ---
    const summaryHeight = 40 + (invoice.taxSummary.length + 2) * 14;
    if (y - summaryHeight < FOOTER_SPACE) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
    y -= 20;
    page.drawText('TAX SUMMARY', { x: MARGIN, y, size: 8, font: fonts.bold, color: GRAY });
    const totalsX = PAGE_WIDTH - MARGIN - 220;
    let summaryY = y - 14;
    for (const tax of invoice.taxSummary) {
      page.drawText(`${tax.componentName} @ ${tax.rate}% on ${tax.taxableValue.value}`, {
        x: MARGIN,
        y: summaryY,
        size: 9,
        font: fonts.regular,
        color: BLACK,
      });
      this.drawRight(page, tax.taxAmount.value, MARGIN + 260, summaryY, 9, fonts.regular, BLACK);
      summaryY -= 14;
    }

    let totalsY = y - 14;
    const totals = [
      ['Taxable Value', invoice.subtotal.value],
      ['Total Tax', invoice.taxAmount.value],
    ];
    for (const [label, value] of totals) {
      page.drawText(label, { x: totalsX + 10, y: totalsY, size: 9, font: fonts.regular, color: GRAY });
      this.drawRight(page, value, totalsX + 210, totalsY, 9, fonts.regular, BLACK);
      totalsY -= 14;
    }
    page.drawRectangle({ x: totalsX, y: totalsY - 8, width: 220, height: 20, color: DARK });
    page.drawText('INVOICE TOTAL', { x: totalsX + 10, y: totalsY - 2, size: 10, font: fonts.bold, color: WHITE });
    this.drawRight(
      page,
      `${invoice.totalAmount.currency} ${invoice.totalAmount.value}`,
      totalsX + 210,
      totalsY - 2,
      10,
      fonts.bold,
      WHITE,
    );

    // --- DECLARATION AND SIGNATURE ---
    page.drawText(
      this.fitText(
        'Supply by stock transfer between registrations of the same legal entity. Tax is not payable on reverse charge.',
        CONTENT_WIDTH,
        8,
        fonts.regular,
      ),
      { x: MARGIN, y: 72, size: 8, font: fonts.regular, color: GRAY },
    );
    this.drawRight(
      page,
      this.fitText(`For ${invoice.sellerLegalName}`, 240, 9, fonts.bold),
      PAGE_WIDTH - MARGIN,
      72,
      9,
      fonts.bold,
      BLACK,
    );
    this.drawRight(page, 'Authorised Signatory', PAGE_WIDTH - MARGIN, 45, 8, fonts.regular, GRAY);

    return Buffer.from(await pdfDoc.save());
  }

  // The line columns: one tax column per component the invoice charges, the description taking the width left over
  private lineColumns(invoice: CustomerBillingDetailResponseDto): Column[] {
    const components = invoice.taxSummary
      .map((tax) => ({ id: tax.taxComponentId, name: tax.componentName }))
      .filter((component, index, all) => all.findIndex((other) => other.id === component.id) === index);
    const taxColumns: Column[] = components.map((component) => ({
      label: component.name,
      width: 68,
      align: 'right',
      value: (line) => {
        const tax = line.taxes.find((candidate) => candidate.taxComponentId === component.id);
        return tax ? `${tax.rate}% ${tax.taxAmount.value}` : '-';
      },
    }));
    const fixed: Column[] = [
      { label: '#', width: 18, align: 'left', value: (_line, index) => String(index + 1) },
      { label: 'Code', width: 52, align: 'left', value: (line) => line.commodityCode ?? '-' },
      {
        label: 'QTY',
        width: 62,
        align: 'right',
        value: (line) => (line.uomSymbol === null ? line.unitQty : `${line.unitQty} ${line.uomSymbol}`),
      },
      { label: 'RATE', width: 58, align: 'right', value: (line) => line.unitPrice.value },
      { label: 'TAXABLE', width: 66, align: 'right', value: (line) => line.taxableValue.value },
    ];
    const used = [...fixed, ...taxColumns].reduce((sum, column) => sum + column.width, 0);
    const description: Column = {
      label: 'DESCRIPTION',
      width: CONTENT_WIDTH - used,
      align: 'left',
      value: (line) => line.itemName,
    };
    return [fixed[0], description, ...fixed.slice(1), ...taxColumns];
  }

  // Draws the dark header row of the lines table, returning where the first row starts
  private drawTableHeader(page: PDFPage, fonts: Fonts, columns: Column[], top: number): number {
    page.drawRectangle({ x: MARGIN, y: top - ROW_HEIGHT, width: CONTENT_WIDTH, height: ROW_HEIGHT, color: DARK });
    this.drawRow(page, fonts.bold, columns, top, (column) => column.label.toUpperCase(), WHITE, 7);
    return top - ROW_HEIGHT;
  }

  // Draws one row of cells, each fitted to its column and aligned
  private drawRow(
    page: PDFPage,
    font: PDFFont,
    columns: Column[],
    top: number,
    text: (column: Column) => string,
    color = BLACK,
    size = 8,
  ): void {
    let x = MARGIN;
    for (const column of columns) {
      const value = this.fitText(text(column), column.width - 8, size, font);
      const textX = column.align === 'right' ? x + column.width - 4 - font.widthOfTextAtSize(value, size) : x + 4;
      page.drawText(value, { x: textX, y: top - ROW_HEIGHT + 7, size, font, color });
      x += column.width;
    }
  }

  // Draws a party's box: its role, legal name, tax registration number, address and site
  private drawPartyBox(
    page: PDFPage,
    fonts: Fonts,
    x: number,
    top: number,
    width: number,
    height: number,
    role: string,
    legalName: string,
    lines: string[],
  ): void {
    page.drawRectangle({
      x,
      y: top - height,
      width,
      height,
      color: LIGHT_GRAY,
      borderColor: BORDER,
      borderWidth: 1,
    });
    page.drawText(role, { x: x + 10, y: top - 14, size: 7, font: fonts.bold, color: GRAY });
    page.drawText(this.fitText(legalName, width - 20, 10, fonts.bold), {
      x: x + 10,
      y: top - 28,
      size: 10,
      font: fonts.bold,
      color: BLACK,
    });
    lines.forEach((line, index) => {
      page.drawText(this.fitText(line, width - 20, 8, fonts.regular), {
        x: x + 10,
        y: top - 42 - index * 12,
        size: 8,
        font: fonts.regular,
        color: DARK,
      });
    });
  }

  // A party's tax registration number, its address as its country writes it when the invoice holds one, and its site
  private partyLines(registrationNumber: string | null, address: Address | null, site: SiteRef | null): string[] {
    const addressLines = address ? addressText(address).split('\n') : [];
    return [
      ...(registrationNumber ? [`Tax Reg. No: ${registrationNumber}`] : []),
      ...addressLines,
      ...(site ? [`Site: ${site.name}`] : []),
    ];
  }

  // Draws text ending at the given x
  private drawRight(
    page: PDFPage,
    text: string,
    right: number,
    y: number,
    size: number,
    font: PDFFont,
    color: ReturnType<typeof rgb>,
  ): void {
    page.drawText(text, { x: right - font.widthOfTextAtSize(text, size), y, size, font, color });
  }

  // Shortens text with an ellipsis until it fits the width
  private fitText(text: string, maxWidth: number, size: number, font: PDFFont): string {
    if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
    let result = text;
    while (result.length > 1 && font.widthOfTextAtSize(`${result}…`, size) > maxWidth) result = result.slice(0, -1);
    return `${result}…`;
  }
}
