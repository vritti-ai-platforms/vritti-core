import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { getMonth, getYear, parseISO } from 'date-fns';
import type { SalesInvoiceSourceType } from '@/db/schema';
import { DocumentCountersDomainRepository } from '../repositories/document-counters.repository';

export const INVOICE_YEAR_START_MONTH: Readonly<Partial<Record<string, number>>> = { IN: 4 };

export const SALES_INVOICE_SERIES_PREFIXES: Record<SalesInvoiceSourceType, string> = { STOCK_TRANSFER_ISSUE: 'ST' };

export const MAX_INVOICE_NUMBER_LENGTH = 16;

const SEQUENCE_DIGITS = 5;

export interface InvoiceNumberRequest {
  sellerRegistrationId: string;
  countryCode: string;
  sourceType: SalesInvoiceSourceType;
  invoiceDate: string;
}

@Injectable()
export class InvoiceNumbersDomainService {
  constructor(private readonly counters: DocumentCountersDomainRepository) {}

  // Takes the next number of the seller registration's series for the source in the invoice date's financial year,
  // e.g. ST/26-27/00001; gapless because the counter moves in the caller's transaction
  async next(request: InvoiceNumberRequest): Promise<string> {
    const startMonth = INVOICE_YEAR_START_MONTH[request.countryCode];
    if (startMonth === undefined) {
      throw new BadRequestException({
        label: 'Invoice Numbering Not Set Up',
        detail: `Invoices can't be numbered in ${request.countryCode} yet: its financial year isn't known to Vritti.`,
      });
    }
    const date = parseISO(request.invoiceDate);
    const startYear = getMonth(date) + 1 >= startMonth ? getYear(date) : getYear(date) - 1;
    const prefix = SALES_INVOICE_SERIES_PREFIXES[request.sourceType];
    const sequence = await this.counters.next(`sales-invoice:${prefix}:${request.sellerRegistrationId}:${startYear}`);
    const invoiceNumber = `${prefix}/${this.yearLabel(startYear, startMonth)}/${sequence.toString().padStart(SEQUENCE_DIGITS, '0')}`;
    if (invoiceNumber.length > MAX_INVOICE_NUMBER_LENGTH) {
      throw new BadRequestException({
        label: 'Invoice Series Full',
        detail: `The ${prefix} series for this registration has run out of numbers for the year.`,
      });
    }
    return invoiceNumber;
  }

  // Labels a financial year by its two-digit start year, and end year when it spans two (26-27)
  private yearLabel(startYear: number, startMonth: number): string {
    const start = String(startYear % 100).padStart(2, '0');
    if (startMonth === 1) return start;
    return `${start}-${String((startYear + 1) % 100).padStart(2, '0')}`;
  }
}
