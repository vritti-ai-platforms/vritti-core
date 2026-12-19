import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  CustomerBillingDocumentTypeValues,
  customerBilling,
  type NewOrderDelivery,
  type OrderDelivery,
  orderDeliveries,
  orderDeliveryNumberSeq,
} from '@/db/schema';

export type OrderDeliveryRow = OrderDelivery & { invoice: { id: string; invoiceNumber: string } | null };

@Injectable()
export class OrderDeliveriesDomainRepository extends PrimaryBaseRepository<typeof orderDeliveries> {
  constructor(database: PrimaryDatabaseService) {
    super(database, orderDeliveries, { sequence: orderDeliveryNumberSeq });
  }

  // Inserts a delivery at the site the transaction is in
  async createDelivery(data: Omit<NewOrderDelivery, 'deliveryNumber'>): Promise<OrderDelivery> {
    const number = await this.nextSequenceValue();
    const [row] = await this.db
      .insert(orderDeliveries)
      .values({ ...data, deliveryNumber: `DLV-${String(number).padStart(5, '0')}` })
      .returning();
    return row;
  }

  // The delivery a courier booking carried, if one left on it
  async findByLogisticsShipmentId(logisticsShipmentId: string): Promise<OrderDelivery | undefined> {
    const [row] = await this.db
      .select()
      .from(orderDeliveries)
      .where(eq(orderDeliveries.logisticsShipmentId, logisticsShipmentId))
      .limit(1);
    return row;
  }

  // Every delivery of an order, first first
  findByOrderId(orderId: string): Promise<OrderDelivery[]> {
    return this.db
      .select()
      .from(orderDeliveries)
      .where(eq(orderDeliveries.orderId, orderId))
      .orderBy(asc(orderDeliveries.handedOverAt));
  }

  // Every delivery of an order, first first, with the customer invoice it was billed on
  findWithInvoices(orderId: string): Promise<OrderDeliveryRow[]> {
    return this.db
      .select({
        ...getColumns(orderDeliveries),
        invoice: sql<OrderDeliveryRow['invoice']>`case when ${customerBilling.id} is null then null
          else json_build_object('id', ${customerBilling.id}, 'invoiceNumber', ${customerBilling.invoiceNumber}) end`,
      })
      .from(orderDeliveries)
      .leftJoin(
        customerBilling,
        and(
          eq(customerBilling.orderDeliveryId, orderDeliveries.id),
          eq(customerBilling.documentType, CustomerBillingDocumentTypeValues.INVOICE),
        ),
      )
      .where(eq(orderDeliveries.orderId, orderId))
      .orderBy(asc(orderDeliveries.handedOverAt));
  }
}
