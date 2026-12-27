import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { PurchaseOrderDeliveryCostsDomainService } from '@domain/purchase-orders/services/purchase-order-delivery-costs.service';
import {
  type CostedInvoice,
  type CostingDirection,
  type CostingPlan,
  SupplierBillingCostingDomainService,
} from '@domain/supplier-billing/services/supplier-billing-costing.service';
import { Injectable } from '@nestjs/common';
import { CostSourceTypeValues, SupplierBillingStatusValues } from '@/db/schema';

@Injectable()
export class SupplierBillingRecostingService {
  constructor(
    private readonly costingService: SupplierBillingCostingDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly itemValuationService: ItemValuationDomainService,
    private readonly deliveryCostsService: PurchaseOrderDeliveryCostsDomainService,
  ) {}

  // Applies or reverses an invoice's final costing, then its landed charges, then the delivery costs it settles — what
  // goods receipts took of them is marked settled, and only the difference moves stock — in the caller's transaction
  async revalue(invoice: CostedInvoice, leCurrencyCode: string, direction: CostingDirection): Promise<void> {
    if (direction === 'reverse') await this.costingService.clearVariances(invoice.id);
    await this.apply(invoice, await this.costingService.planItemCosting(invoice, leCurrencyCode, direction));
    await this.apply(invoice, await this.costingService.planChargeCosting(invoice, leCurrencyCode, direction));
    await this.apply(invoice, await this.costingService.planDeliveryCostCosting(invoice, leCurrencyCode, direction));
    await this.deliveryCostsService.applyClearing(
      await this.costingService.findDeliveryCostClearing(invoice.id),
      direction,
    );
  }

  // Runs a change to an invoice inside the caller's transaction; a posted invoice's costing is reversed before the change
  // and re-applied after it, so its stock carries the edited final cost
  async withPostedCosting<T>(invoice: CostedInvoice, leCurrencyCode: string, change: () => Promise<T>): Promise<T> {
    if (invoice.status !== SupplierBillingStatusValues.POSTED) return change();
    await this.revalue(invoice, leCurrencyCode, 'reverse');
    const result = await change();
    await this.revalue(invoice, leCurrencyCode, 'apply');
    return result;
  }

  // Writes a costing plan: the inventory domain removes and books the costs and revalues the quants, each item's
  // valuation price at its site takes the difference in, and the invoice records its lines' variances
  private async apply(invoice: CostedInvoice, plan: CostingPlan): Promise<void> {
    await this.quantsService.removeCostsBySources(CostSourceTypeValues.SUPPLIER_BILLING, plan.removedCostSourceIds);
    for (const revaluation of plan.revaluations) {
      const quant = await this.quantsService.revalueQuant(
        revaluation.quantId,
        revaluation.costDelta,
        revaluation.onHandDelta,
      );
      await this.itemValuationService.applyInvoiceDifference(
        { ...quant, sourceType: CostSourceTypeValues.SUPPLIER_BILLING, sourceId: invoice.id },
        revaluation.costDelta,
        revaluation.onHandDelta,
      );
    }
    for (const booking of plan.bookings) {
      await this.quantsService.bookCost(booking.cost, booking.allocations);
    }
    await this.costingService.recordVariances(plan.lineVariances);
  }
}
