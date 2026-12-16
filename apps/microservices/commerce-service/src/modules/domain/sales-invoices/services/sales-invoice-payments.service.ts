import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type SalesInvoice,
  SalesInvoiceDocumentTypeValues,
  type SalesInvoicePayment,
  type SalesInvoicePaymentStatus,
  SalesInvoicePaymentStatusValues,
} from '@/db/schema';
import type { CreateSalesInvoicePaymentInput } from '../dto/request/create-sales-invoice-payment.dto';
import { SalesInvoicePaymentsDomainRepository } from '../repositories/sales-invoice-payments.repository';
import { type InvoiceBalance, SalesInvoicesDomainRepository } from '../repositories/sales-invoices.repository';

@Injectable()
export class SalesInvoicePaymentsDomainService {
  private readonly logger = new Logger(SalesInvoicePaymentsDomainService.name);

  constructor(
    private readonly repository: SalesInvoicePaymentsDomainRepository,
    private readonly invoicesRepository: SalesInvoicesDomainRepository,
  ) {}

  // Records a payment against an invoice another legal entity owes, in the caller's transaction: never more than is
  // still outstanding nor dated before the invoice; the invoice's payment status follows
  async create(input: CreateSalesInvoicePaymentInput): Promise<SalesInvoicePayment> {
    const invoice = await this.findPayableOrThrow(input.salesInvoiceId);
    if (input.paymentDate < invoice.invoiceDate) {
      throw new BadRequestException({
        label: 'Payment Before Invoice',
        detail: `${invoice.invoiceNumber} is dated ${invoice.invoiceDate}; a payment against it can't be earlier.`,
        errors: [{ field: 'paymentDate', message: 'Before the invoice date' }],
      });
    }
    const outstanding = outstandingOf(await this.invoicesRepository.findBalance(invoice.id));
    if (input.amount > outstanding) {
      throw new BadRequestException({
        label: 'More Than Outstanding',
        detail: `${invoice.invoiceNumber} has less outstanding than this payment.`,
        errors: [{ field: 'amount', message: 'More than outstanding' }],
      });
    }
    const payment = await this.repository.createOne({
      salesInvoiceId: invoice.id,
      amount: input.amount,
      paymentDate: input.paymentDate,
      method: input.method,
      reference: input.reference,
      createdBy: input.createdBy,
    });
    await this.refreshPaymentStatus(invoice.id);
    this.logger.log(`Recorded payment ${payment.id} on sales invoice ${invoice.invoiceNumber}`);
    return payment;
  }

  // Sets an invoice's payment status from what credit notes and payments took off it
  async refreshPaymentStatus(salesInvoiceId: string): Promise<SalesInvoicePaymentStatus> {
    const paymentStatus = paymentStatusOf(await this.invoicesRepository.findBalance(salesInvoiceId));
    await this.invoicesRepository.update(salesInvoiceId, { paymentStatus });
    return paymentStatus;
  }

  // Returns the payments recorded against an invoice, oldest first
  findByInvoice(salesInvoiceId: string): Promise<SalesInvoicePayment[]> {
    return this.repository.findByInvoice(salesInvoiceId);
  }

  // Returns what is still owed on an invoice
  async findOutstanding(salesInvoiceId: string): Promise<bigint> {
    return outstandingOf(await this.invoicesRepository.findBalance(salesInvoiceId));
  }

  // Loads an invoice another legal entity owes, refusing a credit note and an invoice within one legal entity
  async findPayableOrThrow(salesInvoiceId: string): Promise<SalesInvoice> {
    const invoice = await this.invoicesRepository.findById(salesInvoiceId);
    if (!invoice) throw new NotFoundException('Sales invoice not found.');
    if (invoice.documentType !== SalesInvoiceDocumentTypeValues.INVOICE || invoice.paymentStatus === null) {
      throw new BadRequestException({
        label: 'Nothing Owed',
        detail: `${invoice.invoiceNumber} isn't owed by another of our companies, so no payment is recorded against it.`,
      });
    }
    return invoice;
  }
}

// What is still owed on an invoice: its total less its credit notes and payments
export function outstandingOf(balance: InvoiceBalance): bigint {
  return balance.totalAmount - balance.creditedAmount - balance.paidAmount;
}

// Paid once nothing is outstanding, part paid once something was paid, unpaid before that
export function paymentStatusOf(balance: InvoiceBalance): SalesInvoicePaymentStatus {
  if (outstandingOf(balance) <= 0n) return SalesInvoicePaymentStatusValues.PAID;
  return balance.paidAmount > 0n ? SalesInvoicePaymentStatusValues.PARTIAL : SalesInvoicePaymentStatusValues.UNPAID;
}
