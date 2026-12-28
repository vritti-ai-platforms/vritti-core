import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type {
  CreateDirectReceiptDto,
  DirectReceiptLineDto,
} from '@domain/purchases/dto/request/create-direct-receipt.dto';
import type { DirectReceiptOpenLinesQueryDto } from '@domain/purchases/dto/request/direct-receipt-open-lines-query.dto';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseStatusValues, receivedFirst } from '@/db/schema';
import {
  type DirectOrderLine,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { DirectReceiptOpenLineDto } from '../dto/entity/direct-receipt-open-line.dto';

export interface DirectReceiptSite {
  siteId: string;
  leCurrencyCode: string;
}

interface PlannedDirectLine extends DirectOrderLine {
  currencyCode: string;
}

@Injectable()
export class PurchasesDirectReceiptsService {
  private readonly logger = new Logger(PurchasesDirectReceiptsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly deliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly orderingService: PurchaseOrderingService,
  ) {}

  // Receives what a supplier delivered against released allocations of open purchases at a site that are received
  // before they are invoiced: one confirmed PO per currency and purchasing group across the purchases, each allocation a schedule line at the
  // received quantity and priced by the line or else its allocation, a delivery behind the receipt and a draft receipt
  // of it, all in one transaction
  async create(
    dto: CreateDirectReceiptDto,
    site: DirectReceiptSite,
  ): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    const terms = this.supplierTermsService.requireActiveSnapshot(
      await this.supplierTermsService.findPurchasingSnapshot(dto.supplierId, site.siteId, {
        purchasingOrganizationId: dto.purchasingOrganizationId,
      }),
    );
    const allocations = await this.allocationsService.findForOrdering(
      {
        supplierId: dto.supplierId,
        siteId: site.siteId,
        purchasingOrganizationId: dto.purchasingOrganizationId,
        allocationIds: dto.lines.map((line) => line.allocationId),
        released: true,
      },
      receivedFirst,
    );
    const lines = await Promise.all(dto.lines.map((line) => this.planLine(line, allocations)));
    await this.inventoryItemSitesRepository.canPurchaseAtSite(
      _.uniq(lines.map((line) => line.allocation.inventoryItemId)),
      'lines',
      site.siteId,
    );
    const rates = new Map((dto.exchangeRates ?? []).map((rate) => [rate.currencyCode, rate.rate]));
    this.orderingService.assertRatesGiven(_.uniq(lines.map((line) => line.currencyCode)), rates, site.leCurrencyCode);
    const byOrder = _.groupBy(lines, (line) => `${line.currencyCode}|${line.allocation.purchasingGroupId}`);
    const orderDate = this.orderingService.dateOf(dto.receivedDate);

    const receipt = await this.database.runInTransaction(async () => {
      const purchaseOrderIds: string[] = [];
      for (const key of _.sortBy(Object.keys(byOrder))) {
        const [{ currencyCode, allocation }] = byOrder[key];
        const { po } = await this.orderingService.createDirectOrder({
          siteId: site.siteId,
          purchasingOrganizationId: terms.purchasingOrganizationId,
          purchasingGroupId: allocation.purchasingGroupId,
          supplierId: dto.supplierId,
          currencyCode,
          exchangeRate: this.purchaseOrdersService.resolveExchangeRateOrThrow(
            currencyCode,
            site.leCurrencyCode,
            rates.get(currencyCode),
          ),
          orderDate,
          lines: byOrder[key],
        });
        purchaseOrderIds.push(po.id);
      }
      const orderLines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds(purchaseOrderIds);
      const remainingByLine = await this.deliveryLinesService.findRemainingToDeliver(orderLines.map((line) => line.id));
      return this.orderingService.receiveOpenLines(
        {
          siteId: site.siteId,
          supplierId: dto.supplierId,
          nothingToReceiveDetail: 'The received lines leave nothing to receive.',
        },
        orderLines,
        remainingByLine,
        dto,
      );
    });
    this.logger.log(
      `purchases.directReceipts.create — supplier: ${dto.supplierId}, receipt: ${receipt.data.grNumber}, lines: ${lines.length}`,
    );
    return {
      success: true,
      message: `Goods receipt "${receipt.data.grNumber}" drafted with ${pluralize('line', lines.length, true)} across ${pluralize('purchase', _.uniqBy(lines, (line) => line.allocation.purchaseId).length, true)}.`,
      data: { id: receipt.data.id, grNumber: receipt.data.grNumber },
    };
  }

  // Returns the supplier's released allocations at a site that are received before they are invoiced and still have
  // quantity to receive, on open purchases still receiving
  async findOpenLines(query: DirectReceiptOpenLinesQueryDto, siteId: string): Promise<DirectReceiptOpenLineDto[]> {
    const allocations = await this.allocationsService.findForOrdering(
      {
        supplierId: query.supplierId,
        siteId,
        purchasingOrganizationId: query.purchasingOrganizationId,
        released: true,
      },
      receivedFirst,
    );
    return allocations.flatMap((allocation) => {
      if (!this.isReceiving(allocation)) return [];
      const open = this.allocationsService.openToOrder(allocation);
      return open.gt(0) ? [DirectReceiptOpenLineDto.from(allocation, open)] : [];
    });
  }

  // Checks one received line against its allocation and works out its quantities and price
  private async planLine(line: DirectReceiptLineDto, allocations: OrderingAllocationRow[]): Promise<PlannedDirectLine> {
    const allocation = allocations.find((candidate) => candidate.id === line.allocationId);
    if (!allocation) {
      throw new BadRequestException({
        label: 'Allocation Not Found',
        detail:
          'A line names an allocation that is not a released allocation of this supplier at this site received before it is invoiced.',
        errors: [{ field: 'lines', message: 'Unknown allocation' }],
      });
    }
    if (!this.isReceiving(allocation)) {
      throw new ConflictException({
        label: 'Not Receiving',
        detail: `"${allocation.purchaseNumber}" is no longer receiving, so "${allocation.inventoryItemName}" cannot be received on it.`,
      });
    }
    const { uomQty, field } = this.receivedIn(line, allocation);
    const primaryUomQty = await this.uomConversionsService.toPrimaryUomQuantity(
      allocation.inventoryItemId,
      allocation.uomId,
      uomQty,
      field,
    );
    const currencyCode = line.unitPrice?.currency ?? allocation.currencyCode;
    const entered = await this.uomConversionsService.priceAtUsualContent(
      allocation.inventoryItemId,
      allocation.uomId,
      line,
    );
    const unitPrice = entered.unitPrice
      ? majorToMinor(entered.unitPrice.value, entered.unitPrice.currency, 'unitPrice')
      : allocation.unitPrice;
    const [allocatedContentPrice] = await this.uomConversionsService.findContentPrices([allocation]);
    if (unitPrice === null) {
      throw new BadRequestException({
        label: 'Price Required',
        detail: `"${allocation.inventoryItemName}" on "${allocation.purchaseNumber}" has no price; enter the price it was received at.`,
        errors: [{ field: 'lines', message: 'Price required' }],
      });
    }
    const contentPrice = entered.unitPrice ? entered.contentPrice : allocatedContentPrice;
    return { allocation, uomQty, primaryUomQty, unitPrice, contentPrice, currencyCode };
  }

  // What a line received in the allocation's unit, from whichever of the two quantities it gives
  private receivedIn(
    line: DirectReceiptLineDto,
    allocation: OrderingAllocationRow,
  ): { uomQty: number; field: 'uomQty' | 'primaryQty' } {
    if (line.uomQty !== undefined) return { uomQty: line.uomQty, field: 'uomQty' };
    if (line.primaryQty === undefined) {
      throw new BadRequestException({
        label: 'Quantity Required',
        detail: `Enter how much of "${allocation.inventoryItemName}" was received.`,
        errors: [{ field: 'uomQty', message: 'Quantity is required' }],
      });
    }
    const uomQty = new Decimal(line.primaryQty).times(allocation.uomQty).dividedBy(allocation.primaryUomQty);
    return { uomQty: uomQty.toNumber(), field: 'primaryQty' };
  }

  // Whether an allocation's purchase is open and still receiving
  private isReceiving(allocation: OrderingAllocationRow): boolean {
    return allocation.purchaseStatus === PurchaseStatusValues.OPEN && allocation.receivingClosedAt === null;
  }
}
