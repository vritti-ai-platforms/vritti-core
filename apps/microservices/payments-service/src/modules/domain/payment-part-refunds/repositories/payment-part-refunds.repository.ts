import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { type PaymentPartRefund, PaymentPartRefundStatusValues, paymentPartRefunds } from '@/db/schema';

@Injectable()
export class PaymentPartRefundsDomainRepository extends PrimaryBaseRepository<typeof paymentPartRefunds> {
  constructor(database: PrimaryDatabaseService) {
    super(database, paymentPartRefunds);
  }

  // Returns every refund of part of a payment
  async findByIntentId(intentId: string): Promise<PaymentPartRefund[]> {
    return this.query.findMany({ where: { intentId } });
  }

  // Returns the refund of part of a payment asked for one thing it paid
  async findByReference(intentId: string, referenceId: string): Promise<PaymentPartRefund | undefined> {
    return this.query.findFirst({ where: { intentId, referenceId } });
  }

  // Returns the refunds a gateway has not settled, the longest untouched first
  async findPending(limit: number): Promise<PaymentPartRefund[]> {
    return this.query.findMany({
      where: { status: PaymentPartRefundStatusValues.PENDING },
      orderBy: { updatedAt: 'asc' },
      limit,
    });
  }
}
