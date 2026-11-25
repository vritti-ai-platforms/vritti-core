import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import {
  type PurchaseItemListRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { OrderPurchaseAllocationsDto } from '@domain/purchases/dto/request/order-purchase-allocations.dto';
import type { ReleaseListedPurchaseItemsDto } from '@domain/purchases/dto/request/release-listed-purchase-items.dto';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, type CurrencyCode } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseStatusValues } from '@/db/schema';
import { toSiteStockDisplay } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';
import {
  type DraftOrderRef,
  type OrderingSite,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import {
  type PurchaseReleaseSite,
  PurchasesItemsReleaseService,
} from '../../items/release/services/purchases-items-release.service';
import { PurchaseItemListRowDto, type PurchaseItemListStockDto } from '../dto/entity/purchase-item-list-row.dto';

@Injectable()
export class PurchasesItemListService {
  private readonly logger = new Logger(PurchasesItemListService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly supplierEnrollmentsService: SupplierEnrollmentsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly progressService: PurchaseProgressService,
    private readonly releaseService: PurchasesItemsReleaseService,
  ) {}

  // Puts what the picked allocations still have to order onto their suppliers' open draft POs, refused whole naming each
  // allocation that cannot go and why: its item is released, its purchase is open and still receiving, its supplier is
  // purchasable at the site and orders on purchase orders, the site has not blocked the item and something is left to
  // order. In one transaction they join the drafts at each purchase's site (a new foreign-currency draft needs its rate)
  // and their purchases hear of it
  async order(dto: OrderPurchaseAllocationsDto, site: PurchaseReleaseSite): Promise<SuccessResponseDto> {
    const allocations = await this.allocationsService.findForOrdering({ allocationIds: dto.allocationIds });
    if (allocations.length < dto.allocationIds.length) throw new NotFoundException('Allocation not found.');
    const errors = await this.findOrderProblems(allocations);
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Allocations Need Attention',
        detail: `${pluralize('selected allocation', errors.length, true)} cannot be put on a draft purchase order; untick them and try again.`,
        errors,
      });
    }
    const rates = new Map((dto.exchangeRates ?? []).map((rate) => [rate.currencyCode, rate.rate]));
    const orderings = Object.entries(_.groupBy(allocations, 'siteId')).map(([siteId, ofSite]) => ({
      allocations: ofSite,
      ordering: {
        siteId,
        leCurrencyCode: site.leCurrencyCode,
        siteTimezone: site.siteTimezone,
        exchangeRates: rates,
      } satisfies OrderingSite,
    }));
    const plans = (
      await Promise.all(
        orderings.map(({ allocations: ofSite, ordering }) => this.orderingService.planDrafts(ofSite, ordering)),
      )
    ).flat();
    this.orderingService.assertRatesGiven(
      plans.filter((plan) => plan.needsRate).map((plan) => plan.currencyCode),
      rates,
      site.leCurrencyCode,
    );

    const drafts = await this.database.runInTransaction(async () => {
      const joined: DraftOrderRef[] = [];
      for (const { allocations: ofSite, ordering } of orderings) {
        joined.push(...(await this.orderingService.addAllocations(ofSite, ordering)));
      }
      await this.progressService.notifyPurchases(allocations.map((allocation) => allocation.purchaseId));
      return joined;
    });
    this.logger.log(`purchases.itemList.order — allocations: ${allocations.length}, drafts: ${drafts.length}`);
    const draftNumbers = _.uniq(drafts.map((draft) => (draft.isNew ? `${draft.poNumber} (new)` : draft.poNumber)));
    return {
      success: true,
      message: `${pluralize('allocation', allocations.length, true)} put on draft ${pluralize('purchase order', draftNumbers.length)} ${draftNumbers.join(', ')}.`,
    };
  }

  // Releases the picked items for ordering across their purchases, each purchase's items as one release, all in one
  // transaction and refused whole
  async release(dto: ReleaseListedPurchaseItemsDto, site: PurchaseReleaseSite): Promise<SuccessResponseDto> {
    const items = await this.purchaseItemsRepository.findByIdsOrThrow(dto.purchaseItemIds);
    const groups = _.sortBy(Object.entries(_.groupBy(items, 'purchaseId')), ([purchaseId]) => purchaseId).map(
      ([purchaseId, ofPurchase]) => ({ id: purchaseId, itemIds: ofPurchase.map((item) => item.id) }),
    );
    return this.releaseService.releaseAcrossPurchases(groups, dto.exchangeRates, site);
  }

  // Returns one page of the item list: each allocation of the items on Open purchases (an item without one as its own
  // row) with where it stands, its quantities also in the item's display unit and the item's stock at the purchase's
  // site, valued in the legal entity's currency
  async findForTable(
    state: TableState,
    leCurrencyCode: CurrencyCode,
  ): Promise<{ result: PurchaseItemListRowDto[]; count: number }> {
    const { result, count } = await this.itemsService.findItemListForTable(state);
    return { result: result.map((row) => this.toRow(row, leCurrencyCode)), count };
  }

  // Names what keeps each allocation off a draft PO, one error per allocation that cannot be ordered
  private async findOrderProblems(allocations: OrderingAllocationRow[]): Promise<{ field: string; message: string }[]> {
    const enrollments = _.uniqBy(allocations, (allocation) => `${allocation.supplierId}|${allocation.siteId}`);
    const snapshots = await Promise.all(
      enrollments.map((allocation) =>
        this.supplierEnrollmentsService.findPurchasingSnapshot(allocation.supplierId, allocation.siteId),
      ),
    );
    const snapshotOf = new Map(
      enrollments.map((allocation, index) => [`${allocation.supplierId}|${allocation.siteId}`, snapshots[index]]),
    );
    return allocations.flatMap((allocation) => {
      const problems: string[] = [];
      if (allocation.purchaseStatus !== PurchaseStatusValues.OPEN || allocation.receivingClosedAt !== null) {
        problems.push(`"${allocation.purchaseNumber}" no longer orders`);
      }
      if (allocation.releasedAt === null) problems.push('Not released');
      const supplierProblem = this.supplierEnrollmentsService.purchasableProblemOf(
        snapshotOf.get(`${allocation.supplierId}|${allocation.siteId}`),
      );
      if (supplierProblem) problems.push(`${allocation.supplierName}: ${supplierProblem}`);
      else if (!this.orderingService.ordersFirst(allocation.purchaseType)) {
        problems.push(`${allocation.supplierName} is received directly, not ordered`);
      }
      if (allocation.purchasingBlockedReason !== null) problems.push('Purchasing blocked at this site');
      if (this.orderingService.openToOrder(allocation).lte(0)) problems.push('Nothing left to order');
      return problems.length > 0 ? [{ field: `allocationIds.${allocation.id}`, message: problems.join('; ') }] : [];
    });
  }

  // Shapes a row of the item list with its quantities and stock in the item's display unit
  private toRow(row: PurchaseItemListRow, leCurrencyCode: CurrencyCode): PurchaseItemListRowDto {
    const toDisplay = (qty: number) => this.uomConversionsService.toDisplayUomQuantity(qty, row.displayUnitRatios);
    const quantities = PurchaseItemListRowDto.quantitiesOf(row);
    const stock: PurchaseItemListStockDto = {
      stockStatus: row.stockStatus,
      replenishment: row.replenishment,
      onHand: row.onHand,
      stockValue: CurrencyAmountDto.from(row.stockValue, leCurrencyCode),
      reorderPoint: row.reorderPoint,
      safetyStock: row.safetyStock,
      maxStock: row.maxStock,
      locations: row.locations,
      onPoPrimaryQty: row.onPoPrimaryQty,
      requestedPrimaryQty: row.requestedPrimaryQty,
      display: toSiteStockDisplay(row, toDisplay),
    };
    return PurchaseItemListRowDto.from(
      row,
      quantities,
      this.uomConversionsService.toDisplayUomQuantities(quantities, row.displayUnitRatios),
      stock,
    );
  }
}
