import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { getMonth, getYear, parseISO } from 'date-fns';
import type { CustomerBillingDocumentType } from '@/db/schema';
import { DocumentCountersDomainRepository } from '../repositories/document-counters.repository';

// Each kind of document numbers in its own series per seller registration — per site for a seller without one — and
// fiscal year
export const CUSTOMER_BILLING_SERIES_PREFIXES: Record<CustomerBillingDocumentType, string> = {
  INVOICE: 'IN',
  CREDIT_NOTE: 'CN',
};

export const MAX_INVOICE_NUMBER_LENGTH = 16;

const SEQUENCE_DIGITS = 5;

export interface InvoiceNumberRequest {
  // The seller's tax registration, or null when it bills without one
  sellerRegistrationId: string | null;
  siteId: string;
  // The month (1–12) the seller's fiscal year starts in
  fiscalYearStartMonth: number;
  documentType: CustomerBillingDocumentType;
  invoiceDate: string;
}

@Injectable()
export class InvoiceNumbersDomainService {
  constructor(private readonly counters: DocumentCountersDomainRepository) {}

  // Takes the next number of the seller registration's series — the site's, without one — for the kind of document in
  // the invoice date's fiscal year, e.g. IN/26-27/00001; gapless because the counter moves in the caller's transaction
  async next(request: InvoiceNumberRequest): Promise<string> {
    const startMonth = request.fiscalYearStartMonth;
    const date = parseISO(request.invoiceDate);
    const startYear = getMonth(date) + 1 >= startMonth ? getYear(date) : getYear(date) - 1;
    const prefix = CUSTOMER_BILLING_SERIES_PREFIXES[request.documentType];
    const series =
      request.sellerRegistrationId === null ? `site:${request.siteId}` : `registration:${request.sellerRegistrationId}`;
    const sequence = await this.counters.next(`customer-billing:${prefix}:${series}:${startYear}`);
    const invoiceNumber = `${prefix}/${this.yearLabel(startYear, startMonth)}/${sequence.toString().padStart(SEQUENCE_DIGITS, '0')}`;
    if (invoiceNumber.length > MAX_INVOICE_NUMBER_LENGTH) {
      throw new BadRequestException({
        label: 'Invoice Series Full',
        detail: `The ${prefix} series for this registration has run out of numbers for the year.`,
      });
    }
    return invoiceNumber;
  }

  // Labels a fiscal year by its two-digit start year, and end year when it spans two (26-27)
  private yearLabel(startYear: number, startMonth: number): string {
    const start = String(startYear % 100).padStart(2, '0');
    if (startMonth === 1) return start;
    return `${start}-${String((startYear + 1) % 100).padStart(2, '0')}`;
  }
}
