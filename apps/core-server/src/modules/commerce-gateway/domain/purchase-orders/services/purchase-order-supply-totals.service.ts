import type { PurchaseOrderResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import type { PurchaseOrderSupplyTotalResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import { Injectable } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { SiteTaxContextService } from '@/owner-names/site-tax-context.service';

type SuppliedOrder = Pick<PurchaseOrderResponseDto, 'id' | 'siteId' | 'supplyingSiteId'>;

type SupplyTotalsPattern = `${'le' | 'po' | 'site'}.purchaseOrders.supplyTotals`;

@Injectable()
export class PurchaseOrderSupplyTotalsService {
  constructor(
    private readonly nats: NatsClientService,
    private readonly siteTaxContexts: SiteTaxContextService,
  ) {}

  // Fills what each purchase order comes to: its own total, or where no invoice follows between two sites of ours the
  // supplying site's cost. One more call, made only when one of them is to a site of ours
  async withSupplyTotals<T extends SuppliedOrder>(
    orgId: string,
    pattern: SupplyTotalsPattern,
    purchaseOrders: T[],
  ): Promise<(T & { supplyTotal: PurchaseOrderSupplyTotalResponseDto })[]> {
    const orders = purchaseOrders.flatMap(({ id, siteId, supplyingSiteId }) =>
      supplyingSiteId === null ? [] : [{ id, siteId, supplyingSiteId }],
    );
    const totals = orders.length > 0 ? await this.findTotals(orgId, pattern, orders) : [];
    const totalOf = new Map(totals.map(({ purchaseOrderId, total }) => [purchaseOrderId, total]));
    return purchaseOrders.map((po) => ({ ...po, supplyTotal: totalOf.get(po.id) ?? { kind: 'PRICED' } }));
  }

  // Whether no invoice follows a purchase order, so it has no price to print
  async isWithoutInvoice(orgId: string, pattern: SupplyTotalsPattern, purchaseOrder: SuppliedOrder): Promise<boolean> {
    const [{ supplyTotal }] = await this.withSupplyTotals(orgId, pattern, [purchaseOrder]);
    return supplyTotal.kind !== 'PRICED';
  }

  // Asks what orders to our own sites come to, with what both sites of each buy and sell under
  private async findTotals(
    orgId: string,
    pattern: SupplyTotalsPattern,
    orders: { id: string; siteId: string; supplyingSiteId: string }[],
  ): Promise<{ purchaseOrderId: string; total: PurchaseOrderSupplyTotalResponseDto }[]> {
    const contexts = await this.siteTaxContexts.require(
      orgId,
      orders.flatMap((order) => [order.siteId, order.supplyingSiteId]),
    );
    return this.nats.send('commerce', pattern, { orders, siteTaxContexts: [...contexts.values()] });
  }
}
