import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type CustomerBilling,
  CustomerBillingDocumentTypeValues,
  type CustomerBillingPayment,
  type CustomerBillingPaymentStatus,
  CustomerBillingPaymentStatusValues,
} from '@/db/schema';
import type { CreateCustomerBillingPaymentInput } from '../dto/request/create-customer-billing-payment.dto';
import { CustomerBillingDomainRepository, type InvoiceBalance } from '../repositories/customer-billing.repository';
import { CustomerBillingPaymentsDomainRepository } from '../repositories/customer-billing-payments.repository';

@Injectable()
export class CustomerBillingPaymentsDomainService {
  private readonly logger = new Logger(CustomerBillingPaymentsDomainService.name);

  constructor(
    private readonly repository: CustomerBillingPaymentsDomainRepository,
    private readonly invoicesRepository: CustomerBillingDomainRepository,
  ) {}

  // Records a payment against an invoice another legal entity owes, in the caller's transaction: never more than is
  // still outstanding nor dated before the invoice; the invoice's payment status follows
  async create(input: CreateCustomerBillingPaymentInput): Promise<CustomerBillingPayment> {
    const invoice = await this.findPayableOrThrow(input.customerBillingId);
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
      customerBillingId: invoice.id,
      amount: input.amount,
      paymentDate: input.paymentDate,
      method: input.method,
      reference: input.reference,
      createdBy: input.createdBy,
    });
    await this.refreshPaymentStatus(invoice.id);
    this.logger.log(`Recorded payment ${payment.id} on customer invoice ${invoice.invoiceNumber}`);
    return payment;
  }

  // Sets an invoice's payment status from what credit notes and payments took off it
  async refreshPaymentStatus(customerBillingId: string): Promise<CustomerBillingPaymentStatus> {
    const paymentStatus = paymentStatusOf(await this.invoicesRepository.findBalance(customerBillingId));
    await this.invoicesRepository.update(customerBillingId, { paymentStatus });
    return paymentStatus;
  }

  // Returns the payments recorded against an invoice, oldest first
  findByInvoice(customerBillingId: string): Promise<CustomerBillingPayment[]> {
    return this.repository.findByInvoice(customerBillingId);
  }

  // Returns what is still owed on an invoice
  async findOutstanding(customerBillingId: string): Promise<bigint> {
    return outstandingOf(await this.invoicesRepository.findBalance(customerBillingId));
  }

  // Loads an invoice another legal entity owes, refusing a credit note and an invoice within one legal entity
  async findPayableOrThrow(customerBillingId: string): Promise<CustomerBilling> {
    const invoice = await this.invoicesRepository.findById(customerBillingId);
    if (!invoice) throw new NotFoundException('Customer invoice not found.');
    if (invoice.documentType !== CustomerBillingDocumentTypeValues.INVOICE || invoice.paymentStatus === null) {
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
export function paymentStatusOf(balance: InvoiceBalance): CustomerBillingPaymentStatus {
  if (outstandingOf(balance) <= 0n) return CustomerBillingPaymentStatusValues.PAID;
  return balance.paidAmount > 0n
    ? CustomerBillingPaymentStatusValues.PARTIAL
    : CustomerBillingPaymentStatusValues.UNPAID;
}
