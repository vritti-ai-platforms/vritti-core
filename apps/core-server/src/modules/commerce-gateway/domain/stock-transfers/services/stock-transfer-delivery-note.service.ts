import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { StockTransferDocumentTypeValues } from '../constants/stock-transfer.constants';
import type {
  StockTransferAddressResponseDto,
  StockTransferIssueLineResponseDto,
  StockTransferIssueResponseDto,
} from '../dto/response/stock-transfer-issue-response.dto';

export interface StockTransferDeliveryNotePdf {
  buffer: Buffer;
  filename: string;
}

// What the delivery note names beyond the issue itself: the legal entity both sites belong to and the tax registration
// number they share
export interface StockTransferDeliveryNoteParty {
  legalEntityName: string;
  registrationNumber: string | null;
}

interface Column {
  label: string;
  width: number;
  align: 'left' | 'right';
  value: (line: StockTransferIssueLineResponseDto, index: number) => string;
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

// A delivery note moves goods between sites under one tax registration: no sale, so no tax. It carries the number and
// date, the consigner and consignee with their tax registration number and address, the goods, their quantity and value,
// drawn from the issue's own snapshots
@Injectable()
export class StockTransferDeliveryNoteService {
  // Renders a delivery note issue as an A4 delivery note named after its number; a tax invoice issue has its invoice
  // instead
  async renderPdf(
    issue: StockTransferIssueResponseDto,
    party: StockTransferDeliveryNoteParty,
  ): Promise<StockTransferDeliveryNotePdf> {
    if (issue.documentType !== StockTransferDocumentTypeValues.DELIVERY_NOTE) {
      throw new BadRequestException({
        label: 'Not a Delivery Note',
        detail: `"${issue.issueNumber}" went out on a tax invoice; download the invoice instead.`,
      });
    }
    return { buffer: await this.buildPdf(issue, party), filename: `${issue.issueNumber}-delivery-note.pdf` };
  }

  // Draws the header, the two sites, the note's details, the lines, the total and the signature
  private async buildPdf(issue: StockTransferIssueResponseDto, party: StockTransferDeliveryNoteParty): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    const fonts: Fonts = {
      regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
      bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    };
    let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

    // --- HEADER ---
    page.drawText(this.fitText(party.legalEntityName, CONTENT_WIDTH - 200, 18, fonts.bold), {
      x: MARGIN,
      y: 800,
      size: 18,
      font: fonts.bold,
      color: BLACK,
    });
    this.drawRight(page, 'DELIVERY NOTE', PAGE_WIDTH - MARGIN, 800, 18, fonts.bold, DARK);
    this.drawRight(page, issue.issueNumber, PAGE_WIDTH - MARGIN, 780, 10, fonts.regular, GRAY);
    page.drawRectangle({ x: MARGIN, y: 765, width: CONTENT_WIDTH, height: 2, color: DARK });

    // --- SITES ---
    const boxWidth = (CONTENT_WIDTH - 12) / 2;
    const senderLines = this.siteLines(party.registrationNumber, issue.senderAddress);
    const receiverLines = this.siteLines(party.registrationNumber, issue.receiverAddress);
    const boxHeight = 42 + Math.max(senderLines.length, receiverLines.length) * 12;
    const boxTop = 752;
    this.drawSiteBox(
      page,
      fonts,
      MARGIN,
      boxTop,
      boxWidth,
      boxHeight,
      'CONSIGNER',
      issue.supplyingSite.name,
      senderLines,
    );
    this.drawSiteBox(
      page,
      fonts,
      MARGIN + boxWidth + 12,
      boxTop,
      boxWidth,
      boxHeight,
      'CONSIGNEE',
      issue.receivingSite.name,
      receiverLines,
    );

    // --- DETAILS ---
    const details = [
      ['Note No', issue.issueNumber],
      ['Note Date', issue.issueDate],
      ['Transfer No', issue.transfer.transferNumber],
      ['Reason', 'Stock transfer'],
    ];
    const transportDocument = issue.transportDocument;
    if (transportDocument) {
      details.push([transportDocument.name, `${transportDocument.number} (${transportDocument.date})`]);
      if (transportDocument.vehicleNumber) details.push(['Vehicle', transportDocument.vehicleNumber]);
    }
    let y = boxTop - boxHeight - 18;
    const perRow = 4;
    const detailWidth = CONTENT_WIDTH / perRow;
    details.forEach(([label, value], index) => {
      const x = MARGIN + (index % perRow) * detailWidth;
      const rowY = y - Math.floor(index / perRow) * 28;
      page.drawText(label.toUpperCase(), { x, y: rowY, size: 7, font: fonts.bold, color: GRAY });
      page.drawText(this.fitText(value, detailWidth - 8, 9, fonts.regular), {
        x,
        y: rowY - 12,
        size: 9,
        font: fonts.regular,
        color: BLACK,
      });
    });
    y -= Math.ceil(details.length / perRow) * 28 + 2;

    // --- LINES ---
    const columns = this.lineColumns();
    y = this.drawTableHeader(page, fonts, columns, y);
    for (const [index, line] of issue.lines.entries()) {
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
      page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + CONTENT_WIDTH, y }, thickness: 0.5, color: BORDER });
    }

    // --- TOTAL ---
    if (y - 40 < FOOTER_SPACE) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
    const totalsX = PAGE_WIDTH - MARGIN - 220;
    page.drawRectangle({ x: totalsX, y: y - 30, width: 220, height: 20, color: DARK });
    page.drawText('VALUE AT COST', { x: totalsX + 10, y: y - 24, size: 10, font: fonts.bold, color: WHITE });
    this.drawRight(
      page,
      `${issue.valueAtCost.currency} ${issue.valueAtCost.value}`,
      totalsX + 210,
      y - 24,
      10,
      fonts.bold,
      WHITE,
    );

    // --- DECLARATION AND SIGNATURE ---
    page.drawText(
      this.fitText(
        'Goods moved between sites under the same tax registration for stock transfer, not for sale. No tax is charged.',
        CONTENT_WIDTH - 250,
        8,
        fonts.regular,
      ),
      { x: MARGIN, y: 72, size: 8, font: fonts.regular, color: GRAY },
    );
    this.drawRight(
      page,
      this.fitText(`For ${party.legalEntityName}`, 240, 9, fonts.bold),
      PAGE_WIDTH - MARGIN,
      72,
      9,
      fonts.bold,
      BLACK,
    );
    this.drawRight(page, 'Authorised Signatory', PAGE_WIDTH - MARGIN, 45, 8, fonts.regular, GRAY);

    return Buffer.from(await pdfDoc.save());
  }

  // The line columns, the description taking the width left over
  private lineColumns(): Column[] {
    const fixed: Column[] = [
      { label: '#', width: 18, align: 'left', value: (_line, index) => String(index + 1) },
      { label: 'Code', width: 50, align: 'left', value: (line) => line.commodityCode ?? '-' },
      { label: 'Batch', width: 70, align: 'left', value: (line) => line.lotNumber ?? '-' },
      { label: 'Expiry', width: 60, align: 'left', value: (line) => line.expiryDate ?? '-' },
      { label: 'Qty', width: 70, align: 'right', value: (line) => `${line.stockQty} ${line.stockUomSymbol}` },
      { label: 'Unit Cost', width: 70, align: 'right', value: (line) => line.unitCost.value },
    ];
    const used = fixed.reduce((sum, column) => sum + column.width, 0);
    const description: Column = {
      label: 'Description',
      width: CONTENT_WIDTH - used,
      align: 'left',
      value: (line) => `${line.inventoryItemName} (${line.sku})`,
    };
    return [fixed[0], description, ...fixed.slice(1)];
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

  // Draws a site's box: its role, name, tax registration number and address
  private drawSiteBox(
    page: PDFPage,
    fonts: Fonts,
    x: number,
    top: number,
    width: number,
    height: number,
    role: string,
    siteName: string,
    lines: string[],
  ): void {
    page.drawRectangle({ x, y: top - height, width, height, color: LIGHT_GRAY, borderColor: BORDER, borderWidth: 1 });
    page.drawText(role, { x: x + 10, y: top - 14, size: 7, font: fonts.bold, color: GRAY });
    page.drawText(this.fitText(siteName, width - 20, 10, fonts.bold), {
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

  // A site's tax registration number and address lines, leaving out what it has none of
  private siteLines(registrationNumber: string | null, address: StockTransferAddressResponseDto): string[] {
    const lines = registrationNumber ? [`Tax Reg. No: ${registrationNumber}`] : [];
    if (address.address) lines.push(address.address);
    const locality = [address.city, address.state, address.postalCode].filter((part) => part).join(', ');
    if (locality) lines.push(locality);
    if (address.country) lines.push(address.country);
    return lines;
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
