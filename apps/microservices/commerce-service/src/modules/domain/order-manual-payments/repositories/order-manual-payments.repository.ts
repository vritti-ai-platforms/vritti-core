import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { type OrderManualPayment, orderManualPayments } from '@/db/schema';

@Injectable()
export class OrderManualPaymentsDomainRepository extends PrimaryBaseRepository<typeof orderManualPayments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, orderManualPayments);
  }

  // Returns one recorded payment of the order, none when it belongs to another order
  async findInOrder(orderId: string, id: string): Promise<OrderManualPayment | undefined> {
    return this.model.findFirst({ where: { id, orderId } });
  }

  // Returns the payments recorded against an order, latest first
  async findAllByOrderId(orderId: string): Promise<OrderManualPayment[]> {
    return this.db
      .select()
      .from(orderManualPayments)
      .where(eq(orderManualPayments.orderId, orderId))
      .orderBy(desc(orderManualPayments.paidAt), desc(orderManualPayments.id));
  }
}
