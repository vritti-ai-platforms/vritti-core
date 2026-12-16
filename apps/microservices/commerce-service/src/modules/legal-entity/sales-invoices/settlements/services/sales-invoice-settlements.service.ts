import type { RecordSalesInvoiceSettlementDto } from '@domain/sales-invoices/dto/request/record-sales-invoice-settlement.dto';
import { SalesInvoicePaymentsDomainService } from '@domain/sales-invoices/services/sales-invoice-payments.service';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';

@Injectable()
export class SalesInvoiceSettlementsService {
  private readonly logger = new Logger(SalesInvoiceSettlementsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly salesPaymentsService: SalesInvoicePaymentsDomainService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly billingPaymentsService: SupplierBillingPaymentsDomainService,
  ) {}

  // Records a settlement of an invoice another of our companies owes the legal entity, both sides in one transaction:
  // the payment received against the invoice here, and the payment made against the buyer's copy of it there. Part of
  // what is outstanding may be settled, never more, and never while the buyer's copy is held or its payments blocked
  async create(dto: RecordSalesInvoiceSettlementDto, headers: NatsHeaders): Promise<CreateResponseDto<{ id: string }>> {
    const invoice = await this.salesPaymentsService.findPayableOrThrow(dto.id);
    if (invoice.legalEntityId !== headers.legalEntityId) {
      throw new BadRequestException({
        label: 'Not Your Invoice',
        detail: `${invoice.invoiceNumber} was raised by another company; it records the settlement.`,
      });
    }
    if (dto.amount.currency !== invoice.currencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `${invoice.invoiceNumber} is in ${invoice.currencyCode}; settle it in that currency.`,
        errors: [{ field: 'amount', message: `Must be in ${invoice.currencyCode}` }],
      });
    }
    const amount = majorToMinor(dto.amount.value, invoice.currencyCode as CurrencyCode, 'amount');
    if (amount <= 0n) {
      throw new BadRequestException({
        label: 'Amount Needed',
        detail: 'Enter the amount settled.',
        errors: [{ field: 'amount', message: 'Must be above zero' }],
      });
    }
    const settlement = {
      amount,
      paymentDate: dto.paymentDate,
      method: dto.method,
      reference: dto.reference ?? null,
      createdBy: headers.userId,
    };

    const payment = await this.database.runInTransaction(async () => {
      const received = await this.salesPaymentsService.create({ salesInvoiceId: invoice.id, ...settlement });
      await this.billingPaymentsService.enterLegalEntity(invoice.buyerLegalEntityId);
      const billing = await this.supplierBillingService.findIntercompanyBySalesInvoice(invoice.id);
      if (!billing) {
        throw new BadRequestException({
          label: 'Invoice Not Booked',
          detail: `The buying company has no copy of ${invoice.invoiceNumber} to settle.`,
        });
      }
      await this.billingPaymentsService.createIntercompany(billing, {
        supplierBillingId: billing.id,
        salesInvoicePaymentId: received.id,
        ...settlement,
      });
      return received;
    });
    this.logger.log(`le.salesInvoices.settlements.create — ${invoice.invoiceNumber}, payment ${payment.id}`);
    return {
      success: true,
      message: `Settlement recorded on ${invoice.invoiceNumber}.`,
      data: { id: payment.id },
    };
  }
}
