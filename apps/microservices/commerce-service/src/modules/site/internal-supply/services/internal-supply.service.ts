import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { OrderAllocationsDomainService } from '@domain/order-allocations/services/order-allocations.service';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { type Order, PurchaseOrderStatusValues } from '@/db/schema';

// The two sites of a PO to one of our own sites
export interface InternalSupplySites {
  receivingSite: SiteTaxContextDto;
  supplyingSite: SiteTaxContextDto;
}

@Injectable()
export class InternalSupplyService {
  private readonly logger = new Logger(InternalSupplyService.name);

  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly supplierLeEnrollmentsService: SupplierLeEnrollmentsDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly ordersService: OrdersDomainService,
    private readonly orderAllocationsService: OrderAllocationsDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
  ) {}

  // Readies a PO to one of our sites for confirming, in the caller's transaction: the sites given are the PO's, a sale to
  // another of our companies needs the supplier enrolled in the buying legal entity, one country and both sites
  // registered, and whenever an invoice follows — another company, or another tax registration of the same one — each
  // line is priced at what its item's stock costs at the supplying site, marked up to another company, as an estimate
  // its billing replaces. Returns whether an invoice follows
  async prepare(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
  ): Promise<{ invoiceExpected: boolean }> {
    const { receivingSite, supplyingSite } = sites;
    if (receivingSite.siteId !== po.siteId || supplyingSite.siteId !== po.supplyingSiteId) {
      throw new BadRequestException({
        label: 'Wrong Sites',
        detail: `The sites given aren't those of "${po.poNumber}".`,
      });
    }
    if (lines.length === 0) {
      throw new BadRequestException({ label: 'Nothing Ordered', detail: `Add items to "${po.poNumber}" first.` });
    }
    const otherCompany = receivingSite.legalEntityId !== supplyingSite.legalEntityId;
    const markupPercent = otherCompany ? await this.intercompanyMarkupOf(po, sites) : '0';
    const invoiceExpected = otherCompany || receivingSite.registrationId !== supplyingSite.registrationId;
    if (!invoiceExpected) return { invoiceExpected };

    if (po.currencyCode !== supplyingSite.currencyCode) {
      throw new BadRequestException({
        label: 'Other Currency',
        detail: `"${po.poNumber}" is in ${po.currencyCode}; the supplying site keeps its stock in ${supplyingSite.currencyCode}.`,
      });
    }
    const costs = await this.siteWorkspacesService.runAtSite(supplyingSite, () =>
      this.stockUnitCostsAtSite(_.uniq(lines.map((line) => line.inventoryItemId))),
    );
    const unpriced = lines.filter((line) => !costs.has(line.inventoryItemId));
    if (unpriced.length > 0) {
      throw new BadRequestException({
        label: 'No Stock to Price',
        detail: `${supplyingSite.name} holds none of ${pluralize('item', unpriced.length, true)} on "${po.poNumber}" (${unpriced.map((line) => line.inventoryItemName).join(', ')}), so ${unpriced.length === 1 ? 'it' : 'they'} can't be priced.`,
      });
    }
    const factor = new Decimal(markupPercent).dividedBy(100).plus(1);
    const prices = new Map(
      lines.flatMap((line) => {
        const cost = costs.get(line.inventoryItemId);
        if (cost === undefined) return [];
        const price = new Decimal(cost).times(factor).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
        return [[line.id, BigInt(price.toFixed(0))] as const];
      }),
    );
    await this.purchaseOrderItemsService.setEstimatedPrices(lines, prices);
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    return { invoiceExpected };
  }

  // Places the order the supplying site keeps for a confirmed PO to it and sets its stock aside, in the caller's
  // transaction: the buying legal entity's party, shipped to the receiving site, a line per PO line in the item's stock
  // unit at the PO line's price per stock unit, with what its deliveries move stock and bill by — both sites'
  // registrations, the supplying site's address and fiscal year, and to another company the markup and payment term
  async placeOrder(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<Order> {
    const { receivingSite, supplyingSite } = sites;
    const partyId = await this.partiesService.requireLegalEntityPartyId(receivingSite.legalEntityId);
    const confirmed = await this.purchaseOrdersService.findDetailOrThrow(po.id);
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const intercompany =
      receivingSite.legalEntityId === supplyingSite.legalEntityId
        ? null
        : await this.supplierLeEnrollmentsService.requireIntercompanyTerms(po.supplierId, receivingSite.legalEntityId);
    const order = await this.siteWorkspacesService.runAtSite(supplyingSite, async () => {
      const placed = await this.ordersService.createForPurchaseOrder(
        {
          purchaseOrderId: po.id,
          poNumber: po.poNumber,
          partyId,
          receivingSiteName: receivingSite.name,
          receivingAddress: receivingSite.address,
          currencyCode: po.currencyCode,
          lines: lines.map((line) => ({
            purchaseOrderItemId: line.id,
            inventoryItemId: line.inventoryItemId,
            quantity: new Decimal(line.primaryUomQty).minus(line.cancelledPrimaryQty).toNumber(),
            unitPrice: line.primaryUomUnitPrice,
          })),
        },
        supplyingSite.siteId,
      );
      await this.ordersService.recordB2bTerms({
        orderId: placed.id,
        purchaseOrderNumber: po.poNumber,
        buyerSiteId: receivingSite.siteId,
        buyerLegalEntityId: receivingSite.legalEntityId,
        sellerRegistrationId: supplyingSite.registrationId,
        buyerRegistrationId: receivingSite.registrationId,
        sellerAddress: supplyingSite.address,
        fiscalYearStartMonth: supplyingSite.fiscalYearStartMonth,
        invoiceExpected: confirmed.invoiceExpected,
        transferMarkupPercent: intercompany ? intercompany.transferMarkupPercent : null,
        paymentTermId: intercompany ? intercompany.paymentTermId : null,
      });
      await this.orderAllocationsService.allocate(placed.id);
      return placed;
    });
    this.logger.log(`PO ${po.poNumber} placed order ${order.orderNumber} at ${supplyingSite.name}`);
    return order;
  }

  // Brings the order the supplying site keeps for a PO to one of our sites to what the PO still orders — nothing once it
  // is cancelled — at that site, in the caller's transaction: what the order held is freed, its lines follow and what
  // stock there is is set aside again for what is left. A PO to an outside supplier, or one with no order placed yet,
  // changes nothing
  async followPurchaseOrder(purchaseOrderId: string): Promise<void> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    if (po.supplyingSiteId === null || po.supplyingLegalEntityId === null) return;
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const cancelled = po.status === PurchaseOrderStatusValues.CANCELLED;
    const dues = new Map(
      lines.map((line) => [
        line.id,
        cancelled ? 0 : new Decimal(line.primaryUomQty).minus(line.cancelledPrimaryQty).toNumber(),
      ]),
    );
    await this.siteWorkspacesService.runAtSite(
      { siteId: po.supplyingSiteId, legalEntityId: po.supplyingLegalEntityId },
      async () => {
        const order = await this.ordersService.findB2bByPurchaseOrder(po.id);
        if (!order) return;
        await this.orderAllocationsService.release(order.id);
        if (await this.ordersService.followPurchaseOrder(order, dues)) {
          await this.orderAllocationsService.allocate(order.id);
        }
      },
    );
  }

  // The markup the supplier sells to the buying company at, refusing a sale across countries or between sites without a
  // tax registration, which its invoice has to name
  private async intercompanyMarkupOf(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<string> {
    const { receivingSite, supplyingSite } = sites;
    const terms = await this.supplierLeEnrollmentsService.requireIntercompanyTerms(
      po.supplierId,
      receivingSite.legalEntityId,
    );
    if (receivingSite.countryCode !== supplyingSite.countryCode) {
      throw new BadRequestException({
        label: 'Another Country',
        detail: 'Stock moves between our companies within one country only; across borders it is an export.',
      });
    }
    if (!receivingSite.registrationId || !supplyingSite.registrationId) {
      throw new BadRequestException({
        label: 'Tax Registration Needed',
        detail: `A sale to another of our companies travels on a tax invoice naming both sites' registrations; register ${receivingSite.registrationId ? supplyingSite.name : receivingSite.name} first.`,
      });
    }
    return terms.transferMarkupPercent;
  }

  // What each item's stock at the site the transaction is in costs per stock unit, weighed by quantity across its quants
  // free to pick; an item with none is left out
  private async stockUnitCostsAtSite(inventoryItemIds: string[]): Promise<Map<string, string>> {
    const quants = await this.quantsRepository.findPickQuants(inventoryItemIds);
    const costs = new Map<string, string>();
    for (const [inventoryItemId, ofItem] of Object.entries(_.groupBy(quants, 'inventoryItemId'))) {
      const quantity = ofItem.reduce((sum, quant) => sum.plus(quant.quantity), new Decimal(0));
      if (quantity.lte(0)) continue;
      const value = ofItem.reduce(
        (sum, quant) => sum.plus(new Decimal(quant.quantity).times(quant.unitCost.toString())),
        new Decimal(0),
      );
      costs.set(inventoryItemId, value.dividedBy(quantity).toString());
    }
    return costs;
  }
}
