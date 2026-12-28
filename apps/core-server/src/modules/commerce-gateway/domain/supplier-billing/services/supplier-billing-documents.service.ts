import { BrevoClient, BrevoError, BrevoTimeoutError } from '@getbrevo/brevo';
import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import {
  type SupplierBillingDetailResponseDto,
  SupplierBillingLineTypeValues,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
} from '../dto/response/supplier-billing-response.dto';
import {
  buildSelfInvoiceEmailHtml,
  buildSelfInvoiceEmailText,
  type SelfInvoiceSupplier,
} from '../templates/self-invoice.email';

export interface SupplierBillingPdf {
  buffer: Buffer;
  filename: string;
}

// A posted self-invoice is our document to the supplier: it is printed and emailed to them so they know what they will
// be paid
@Injectable()
export class SupplierBillingDocumentsService {
  private readonly logger = new Logger(SupplierBillingDocumentsService.name);
  private readonly brevoClient: BrevoClient;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor(
    private readonly nats: NatsClientService,
    private readonly configService: ConfigService,
  ) {
    const apiKey = this.configService.get<string>('BREVO_API_KEY');
    const senderEmail = this.configService.get<string>('SENDER_EMAIL');
    const senderName = this.configService.get<string>('SENDER_NAME');
    if (!apiKey || !senderEmail || !senderName) {
      throw new Error('Missing email configuration for self-invoice emails.');
    }
    this.brevoClient = new BrevoClient({ apiKey, maxRetries: 3 });
    this.senderEmail = senderEmail;
    this.senderName = senderName;
  }

  // Emails a posted self-invoice with its PDF to the given address or the supplier's own, returning who it went to
  async email(
    invoice: SupplierBillingDetailResponseDto,
    recipientOverride: string | null | undefined,
  ): Promise<string> {
    this.assertSendable(invoice);
    const supplier = await this.findSupplier(invoice.supplierId);
    const recipientEmail = recipientOverride?.trim() || supplier.email;
    if (!recipientEmail) {
      throw new BadRequestException({
        label: 'Missing Recipient Email',
        detail: 'The supplier has no email address. Enter the address to send this self-invoice to.',
      });
    }
    const pdf = await this.buildPdf(invoice, supplier);
    try {
      await this.brevoClient.transactionalEmails.sendTransacEmail({
        sender: { email: this.senderEmail, name: this.senderName },
        to: [{ email: recipientEmail, name: supplier.name ?? undefined }],
        subject: `Self-Billed Invoice ${invoice.documentNumber}`,
        htmlContent: buildSelfInvoiceEmailHtml(invoice, supplier, invoice.siteName),
        textContent: buildSelfInvoiceEmailText(invoice, supplier, invoice.siteName),
        attachment: [{ name: this.fileName(invoice), content: pdf.toString('base64') }],
      });
    } catch (error) {
      if (error instanceof BrevoTimeoutError) {
        throw new InternalServerErrorException('Failed to send self-invoice email: timeout');
      }
      if (error instanceof BrevoError) {
        throw new InternalServerErrorException(`Failed to send self-invoice email: ${error.message}`);
      }
      throw error;
    }
    this.logger.log(`Emailed self-invoice ${invoice.documentNumber} to ${recipientEmail}`);
    return recipientEmail;
  }

  // Renders a posted self-invoice as an A4 PDF
  async renderPdf(invoice: SupplierBillingDetailResponseDto): Promise<SupplierBillingPdf> {
    this.assertSendable(invoice);
    const supplier = await this.findSupplier(invoice.supplierId);
    return { buffer: await this.buildPdf(invoice, supplier), filename: this.fileName(invoice) };
  }

  // Only a posted self-invoice is ours to print and send; a supplier's own invoice came from them
  private assertSendable(invoice: SupplierBillingDetailResponseDto): void {
    if (invoice.source !== SupplierBillingSourceValues.SELF_INVOICED) {
      throw new BadRequestException({
        label: 'Not a Self-Invoice',
        detail: `"${invoice.documentNumber}" is the supplier's own invoice; only our self-invoices are printed and sent.`,
      });
    }
    if (invoice.status !== SupplierBillingStatusValues.POSTED) {
      throw new BadRequestException({
        label: 'Self-Invoice Not Posted',
        detail: `Post "${invoice.documentNumber}" before printing or sending it.`,
      });
    }
  }

  // Reads the supplier's name and email the self-invoice is addressed to
  private findSupplier(supplierId: string): Promise<SelfInvoiceSupplier> {
    return this.nats.send<SelfInvoiceSupplier>('commerce', 'le.suppliers.findById', { id: supplierId });
  }

  private fileName(invoice: SupplierBillingDetailResponseDto): string {
    return `${invoice.documentNumber.replaceAll(/\s+/g, '-')}.pdf`;
  }

  // Draws the self-invoice as an A4 PDF: who issues it on whose behalf, its dates and orders, the lines and the totals
  private async buildPdf(invoice: SupplierBillingDetailResponseDto, supplier: SelfInvoiceSupplier): Promise<Buffer> {
    const BLACK = rgb(0.067, 0.094, 0.153);
    const DARK = rgb(0.122, 0.161, 0.216);
    const GRAY = rgb(0.42, 0.447, 0.502);
    const LIGHT = rgb(0.976, 0.98, 0.984);
    const BORDER = rgb(0.898, 0.914, 0.922);
    const WHITE = rgb(1, 1, 1);
    const PAGE_WIDTH = 595.28;
    const PAGE_HEIGHT = 841.89;
    const MARGIN = 40;
    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

    const amount = (value: CurrencyAmountDto) => `${value.currency} ${value.value}`;
    const fitText = (text: string, width: number, size: number, f = font) => {
      if (f.widthOfTextAtSize(text, size) <= width) return text;
      let result = text;
      while (result.length > 1 && f.widthOfTextAtSize(`${result}…`, size) > width) result = result.slice(0, -1);
      return `${result}…`;
    };
    const right = (text: string, x: number, y: number, size: number, f = font, color = BLACK) =>
      page.drawText(text, { x: x - f.widthOfTextAtSize(text, size), y, size, font: f, color });

    page.drawText(fitText(invoice.siteName, 300, 20, bold), { x: MARGIN, y: 800, size: 20, font: bold, color: BLACK });
    right('SELF-BILLED INVOICE', PAGE_WIDTH - MARGIN, 800, 16, bold, DARK);
    right(invoice.documentNumber, PAGE_WIDTH - MARGIN, 780, 11, font, GRAY);
    page.drawText(
      fitText(
        `Issued by ${invoice.siteName} on behalf of ${supplier.name ?? 'the supplier'} under a self-billing agreement`,
        CONTENT_WIDTH,
        9,
      ),
      { x: MARGIN, y: 760, size: 9, font, color: GRAY },
    );
    page.drawRectangle({ x: MARGIN, y: 748, width: CONTENT_WIDTH, height: 2, color: DARK });

    const boxTop = 736;
    const boxHeight = 84;
    const boxWidth = (CONTENT_WIDTH - 12) / 2;
    const detailsX = MARGIN + boxWidth + 12;
    for (const x of [MARGIN, detailsX]) {
      page.drawRectangle({
        x,
        y: boxTop - boxHeight,
        width: boxWidth,
        height: boxHeight,
        color: LIGHT,
        borderColor: BORDER,
        borderWidth: 1,
      });
    }
    page.drawText('SUPPLIER', { x: MARGIN + 10, y: boxTop - 16, size: 8, font: bold, color: GRAY });
    page.drawText(fitText(supplier.name ?? '-', boxWidth - 20, 11, bold), {
      x: MARGIN + 10,
      y: boxTop - 30,
      size: 11,
      font: bold,
      color: BLACK,
    });
    if (supplier.email) {
      page.drawText(fitText(supplier.email, boxWidth - 20, 9), {
        x: MARGIN + 10,
        y: boxTop - 44,
        size: 9,
        font,
        color: GRAY,
      });
    }
    page.drawText('INVOICE DETAILS', { x: detailsX + 10, y: boxTop - 16, size: 8, font: bold, color: GRAY });
    const details = [
      ['Invoice Date', invoice.documentDate],
      ['Tax Date', invoice.taxDate],
      ['Due Date', invoice.dueDate],
      ['Purchase Orders', invoice.poNumbers.join(', ') || '-'],
    ];
    details.forEach(([label, value], index) => {
      const y = boxTop - 32 - index * 13;
      page.drawText(label, { x: detailsX + 10, y, size: 9, font, color: GRAY });
      right(fitText(value, boxWidth - 110, 9), detailsX + boxWidth - 10, y, 9);
    });

    const columns = { item: MARGIN + 8, qty: MARGIN + 330, price: MARGIN + 425, total: MARGIN + CONTENT_WIDTH - 8 };
    const rowHeight = 22;
    let y = boxTop - boxHeight - 16;
    page.drawRectangle({ x: MARGIN, y: y - rowHeight, width: CONTENT_WIDTH, height: rowHeight, color: DARK });
    page.drawText('ITEM / CHARGE', { x: columns.item, y: y - rowHeight + 7, size: 8, font: bold, color: WHITE });
    right('QTY', columns.qty, y - rowHeight + 7, 8, bold, WHITE);
    right('UNIT PRICE', columns.price, y - rowHeight + 7, 8, bold, WHITE);
    right('AMOUNT', columns.total, y - rowHeight + 7, 8, bold, WHITE);
    y -= rowHeight;

    for (const [index, line] of invoice.lines.entries()) {
      if (y - rowHeight < 140) {
        page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN;
      }
      const rowY = y - rowHeight;
      if (index % 2 === 1) {
        page.drawRectangle({ x: MARGIN, y: rowY, width: CONTENT_WIDTH, height: rowHeight, color: LIGHT });
      }
      page.drawLine({
        start: { x: MARGIN, y: rowY },
        end: { x: MARGIN + CONTENT_WIDTH, y: rowY },
        thickness: 0.5,
        color: BORDER,
      });
      const name =
        line.lineType === SupplierBillingLineTypeValues.ITEM
          ? [
              line.inventoryItemName ?? '-',
              line.lotNumber ? `Batch ${line.lotNumber}` : null,
              line.contentPrice &&
                `${line.contentQty} ${line.contentPrice.uomSymbol} at ${amount(line.contentPrice.unitPrice)}`,
            ]
              .filter(Boolean)
              .join(' · ')
          : (line.description ?? 'Delivery cost');
      page.drawText(fitText(name, 280, 9), { x: columns.item, y: rowY + 7, size: 9, font, color: BLACK });
      if (line.lineType === SupplierBillingLineTypeValues.ITEM) {
        right(`${line.invoicedQty ?? 0} ${line.uomSymbol ?? ''}`.trim(), columns.qty, rowY + 7, 9);
      }
      right(amount(line.unitPrice), columns.price, rowY + 7, 9);
      right(amount(line.lineTotal), columns.total, rowY + 7, 9);
      y = rowY;
    }

    const totalsX = PAGE_WIDTH - MARGIN - 220;
    y -= 16;
    for (const [label, value] of [
      ['Subtotal', invoice.subtotal],
      ['Discount', invoice.discountAmount],
      ['Tax', invoice.taxAmount],
    ] as const) {
      page.drawText(label, { x: totalsX + 10, y, size: 9, font, color: GRAY });
      right(amount(value), PAGE_WIDTH - MARGIN - 10, y, 9);
      y -= 14;
    }
    page.drawRectangle({ x: totalsX, y: y - 18, width: 220, height: 22, color: DARK });
    page.drawText('TOTAL', { x: totalsX + 10, y: y - 11, size: 10, font: bold, color: WHITE });
    right(amount(invoice.totalAmount), PAGE_WIDTH - MARGIN - 10, y - 11, 10, bold, WHITE);

    if (invoice.notes) {
      page.drawText('NOTES', { x: MARGIN, y: y - 50, size: 8, font: bold, color: GRAY });
      page.drawText(fitText(invoice.notes, CONTENT_WIDTH, 9), { x: MARGIN, y: y - 64, size: 9, font, color: BLACK });
    }

    const footer = `Self-billed invoice ${invoice.documentNumber} · The supplier agrees not to issue its own invoice for these goods`;
    page.drawText(fitText(footer, CONTENT_WIDTH, 8), {
      x: (PAGE_WIDTH - font.widthOfTextAtSize(fitText(footer, CONTENT_WIDTH, 8), 8)) / 2,
      y: 45,
      size: 8,
      font,
      color: GRAY,
    });
    return Buffer.from(await pdf.save());
  }
}
