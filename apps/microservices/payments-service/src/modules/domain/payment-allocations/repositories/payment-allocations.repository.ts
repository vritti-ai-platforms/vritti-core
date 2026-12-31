import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { type PaymentAllocation, paymentAllocations } from '@/db/schema';

@Injectable()
export class PaymentAllocationsDomainRepository extends PrimaryBaseRepository<typeof paymentAllocations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, paymentAllocations);
  }

  // Every store's share of an intent, in the order they were written
  async findByIntent(intentId: string): Promise<PaymentAllocation[]> {
    return this.query.findMany({ where: { intentId }, orderBy: { id: 'asc' } });
  }
}
