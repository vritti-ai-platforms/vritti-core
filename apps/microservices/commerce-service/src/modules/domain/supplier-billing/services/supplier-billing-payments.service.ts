import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import {
  type SupplierBillingPayment,
  type SupplierBillingPaymentStatus,
  SupplierBillingPaymentStatusValues,
} from '@/db/schema';
import type { CreateIntercompanyBillingPaymentInput } from '../dto/request/create-intercompany-billing-payment.dto';
import { SupplierBillingDomainRepository, type SupplierBillingRow } from '../repositories/supplier-billing.repository';
import {
  type BillingBalance,
  SupplierBillingPaymentsDomainRepository,
} from '../repositories/supplier-billing-payments.repository';

@Injectable()
export class SupplierBillingPaymentsDomainService {
  private readonly logger = new Logger(SupplierBillingPaymentsDomainService.name);

  constructor(
    private readonly repository: SupplierBillingPaymentsDomainRepository,
    private readonly invoicesRepository: SupplierBillingDomainRepository,
  ) {}

  // Records the receiving legal entity's side of an intercompany settlement, in the caller's transaction: refused while
  // a hold or the supplier's payment block stops payment, and never more than is still owed; its status follows
  async createIntercompany(
    billing: SupplierBillingRow,
    input: CreateIntercompanyBillingPaymentInput,
  ): Promise<SupplierBillingPayment> {
    assertPayable(billing);
    const outstanding = outstandingOf(await this.repository.findBalance(billing.id));
    if (input.amount > outstanding) {
      throw new BadRequestException({
        label: 'More Than Outstanding',
        detail: `Invoice "${billing.documentNumber}" has less outstanding at the receiving company than this payment.`,
        errors: [{ field: 'amount', message: 'More than outstanding' }],
      });
    }
    const payment = await this.repository.createOne({
      supplierBillingId: billing.id,
      customerBillingPaymentId: input.customerBillingPaymentId,
      amount: input.amount,
      paymentDate: input.paymentDate,
      method: input.method,
      reference: input.reference,
      createdBy: input.createdBy,
    });
    await this.refreshPaymentStatus(billing.id);
    this.logger.log(`Recorded payment ${payment.id} on supplier invoice ${billing.documentNumber}`);
    return payment;
  }

  // Sets a supplier invoice's payment status from what its notes and payments changed of it
  async refreshPaymentStatus(supplierBillingId: string): Promise<SupplierBillingPaymentStatus> {
    const paymentStatus = paymentStatusOf(await this.repository.findBalance(supplierBillingId));
    await this.invoicesRepository.update(supplierBillingId, { paymentStatus });
    return paymentStatus;
  }

  // Moves the rest of the transaction into the receiving legal entity's workspace, where its copy of an invoice lives
  enterLegalEntity(legalEntityId: string): Promise<void> {
    return this.repository.enterLegalEntity(legalEntityId);
  }

  // Returns the payments made against a supplier invoice, oldest first
  findByBilling(supplierBillingId: string): Promise<SupplierBillingPayment[]> {
    return this.repository.findByBilling(supplierBillingId);
  }
}

// Refuses paying an invoice a blocking hold or the supplier's payment block stops
export function assertPayable(
  billing: Pick<SupplierBillingRow, 'documentNumber' | 'openHoldCount' | 'isSupplierPaymentBlocked'>,
): void {
  if (billing.openHoldCount > 0) {
    throw new BadRequestException({
      label: 'Payment On Hold',
      detail: `Invoice "${billing.documentNumber}" is held at the receiving company until what it bills is received.`,
    });
  }
  if (billing.isSupplierPaymentBlocked) {
    throw new BadRequestException({
      label: 'Payment Blocked',
      detail: `Payments to this supplier are blocked at the receiving company.`,
    });
  }
}

// What is still owed on a supplier invoice: its total and debit notes less its credit notes and payments
export function outstandingOf(balance: BillingBalance): bigint {
  return balance.totalAmount + balance.debitedAmount - balance.creditedAmount - balance.paidAmount;
}

// Paid once nothing is outstanding, part paid once something was paid, unpaid before that
export function paymentStatusOf(balance: BillingBalance): SupplierBillingPaymentStatus {
  if (outstandingOf(balance) <= 0n) return SupplierBillingPaymentStatusValues.PAID;
  return balance.paidAmount > 0n
    ? SupplierBillingPaymentStatusValues.PARTIAL
    : SupplierBillingPaymentStatusValues.UNPAID;
}
