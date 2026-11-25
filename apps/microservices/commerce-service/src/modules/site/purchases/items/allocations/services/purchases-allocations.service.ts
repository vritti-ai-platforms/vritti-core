import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { CreatePurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/request/create-purchase-allocation.dto';
import type { CreatePurchaseAllocationsFromQuotationDto } from '@domain/purchase-item-allocations/dto/request/create-purchase-allocations-from-quotation.dto';
import type { UpdatePurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/request/update-purchase-allocation.dto';
import { PurchaseItemAllocationsDomainRepository } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import {
  type AllocationContext,
  type AllocationNeed,
  type AllocationQuantity,
  PurchaseItemAllocationsDomainService,
} from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseItemRow } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainRepository } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import type { PurchaseQuotationItemTermsDto } from '@domain/supplier-quotations/dto/entity/purchase-quotation-item-terms.dto';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';
import type { Supplier } from '@/db/schema';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchaseItemAllocationRowDto } from '../dto/entity/purchase-item-allocation-row.dto';

interface QuotedAllocationLine {
  term: PurchaseQuotationItemTermsDto & { purchaseItemId: string };
  item: PurchaseItemRow;
  supplier: Supplier;
  quantity: AllocationQuantity;
}

@Injectable()
export class PurchasesAllocationsService {
  private readonly logger = new Logger(PurchasesAllocationsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly allocationsRepository: PurchaseItemAllocationsDomainRepository,
    private readonly suppliersService: SuppliersDomainService,
    private readonly supplierEnrollmentsService: SupplierEnrollmentsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
  ) {}

  // Allocates part of an unreleased purchase item to a supplier actively enrolled and supplying it at the site, no more
  // than the item still needs save rounding up to a whole unit; not on a purchase that requires quotations, nor for an
  // item the site has blocked buying
  async create(dto: CreatePurchaseAllocationDto): Promise<CreateResponseDto<{ id: string }>> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.allocationsRepository.assertEnteredAllowed(purchase);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, dto.purchaseItemId);
    await this.inventoryItemSitesRepository.canPurchaseAtSite(
      [item.inventoryItemId],
      'purchaseItemId',
      purchase.siteId,
    );
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    await this.purchasingRulesService.assertSourced(
      supplier.id,
      purchase.siteId,
      [{ inventoryItemId: item.inventoryItemId, uomId: dto.uomId }],
      'supplierId',
    );
    const need = await this.needOf(item, dto.uomId);
    const quantity = this.quantityIn(need, dto.primaryQty);
    const context = await this.contextOf(purchase, item, supplier);

    const allocation = await this.allocationsService.create(context, dto, quantity, need, supplier.currencyCode);
    this.logger.log(
      `purchases.allocations.create — ${purchase.purchaseNumber}, item: ${item.id}, supplier: ${supplier.id}`,
    );
    return {
      success: true,
      message: `"${item.inventoryItemName}" allocated on "${purchase.purchaseNumber}".`,
      data: { id: allocation.id },
    };
  }

  // Allocates purchase items from posted quotation lines valid today, the named lines or every line of the named
  // quotation: each line's purchase item gets the line's unit, price and scheme for what is still to allocate of it,
  // rounded up to whole units of the line, lines for the same item sharing what it still needs; items already fully
  // allocated or released, and those the site has blocked buying, are skipped
  async createFromQuotation(dto: CreatePurchaseAllocationsFromQuotationDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const lineIds = dto.supplierQuotationId
      ? await this.supplierQuotationsService.findLineIdsForPurchase(purchase.id, dto.supplierQuotationId)
      : (dto.supplierQuotationItemIds ?? []);
    const terms = this.allocationsService.requireQuotedItems(
      lineIds,
      await this.supplierQuotationsService.findPostedItemsForPurchase(
        purchase.id,
        purchase.siteId,
        lineIds,
        formatISO(new Date(), { representation: 'date' }),
      ),
    );
    const blockedItemIds = new Set(
      await this.inventoryItemSitesRepository.findBlockedItemIds(
        terms.map((term) => term.inventoryItemId),
        purchase.siteId,
      ),
    );
    const [items, factors] = await Promise.all([
      this.purchaseItemsRepository.findManyOnPurchaseOrThrow(
        purchase.id,
        terms.map((term) => term.purchaseItemId),
      ),
      this.uomConversionsService.resolveFactors(
        terms.map((term) => ({ inventoryItemId: term.inventoryItemId, uomId: term.uomId })),
      ),
    ]);
    const termsBySupplier = _.groupBy(terms, 'supplierId');
    const suppliers = await Promise.all(
      Object.entries(termsBySupplier).map(async ([supplierId, supplierTerms]) => {
        const [supplier] = await Promise.all([
          this.suppliersService.findByIdOrThrow(supplierId),
          this.purchasingRulesService.assertSourced(
            supplierId,
            purchase.siteId,
            supplierTerms.map((term) => ({ inventoryItemId: term.inventoryItemId, uomId: term.uomId })),
            'supplierQuotationItemIds',
          ),
        ]);
        return supplier;
      }),
    );
    const itemsById = _.keyBy(items, 'id');
    const suppliersById = _.keyBy(suppliers, 'id');
    const allocatedByItemId = new Map(items.map((item) => [item.id, new Decimal(item.allocatedPrimaryQty)]));
    let fullyAllocatedCount = 0;
    const lines = terms.flatMap((term): QuotedAllocationLine[] => {
      if (blockedItemIds.has(term.inventoryItemId)) return [];
      const item = itemsById[term.purchaseItemId];
      if (item.releasedAt !== null) return [];
      const allocated = allocatedByItemId.get(item.id) ?? new Decimal(0);
      const toAllocate = new Decimal(item.primaryQty).minus(allocated);
      if (toAllocate.lte(0)) {
        fullyAllocatedCount += 1;
        return [];
      }
      const factor = factors.get(term.inventoryItemId, term.uomId);
      if (!factor) {
        throw new BadRequestException({
          label: 'Unit Not Convertible',
          detail: `"${item.inventoryItemName}" has no conversion from the quoted unit to its primary unit.`,
        });
      }
      const primaryPerUnit = factor.toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();
      const quantity = this.allocationsService.quotedQuantity(toAllocate.toNumber(), primaryPerUnit, term);
      allocatedByItemId.set(
        item.id,
        allocated.plus(
          this.allocationsService.coveredPrimaryQty(quantity, {
            schemeBuyQty: term.schemeBuyQty,
            schemeFreeQty: term.schemeFreeQty,
            hasScheme: term.schemeBuyQty !== null && term.schemeFreeQty !== null,
          }),
        ),
      );
      return [{ term, item, supplier: suppliersById[term.supplierId], quantity }];
    });
    if (lines.length === 0) {
      throw new BadRequestException({
        label: 'Nothing to Allocate',
        detail: 'Every item these quotation lines quote is already fully allocated, or the site has blocked buying it.',
      });
    }

    const contexts = await Promise.all(lines.map(({ item, supplier }) => this.contextOf(purchase, item, supplier)));
    await this.database.runInTransaction(() =>
      this.allocationsService.createFromQuotation(
        lines.map(({ term, quantity }, index) => ({ context: contexts[index], terms: term, quantity })),
      ),
    );
    this.logger.log(`purchases.allocations.createFromQuotation — ${purchase.purchaseNumber}, lines: ${lines.length}`);
    return {
      success: true,
      message: `${pluralize('quotation line', lines.length, true)} allocated on "${purchase.purchaseNumber}".${
        blockedItemIds.size > 0 ? ` ${pluralize('item', blockedItemIds.size, true)} skipped: purchasing blocked.` : ''
      }${fullyAllocatedCount > 0 ? ` ${pluralize('line', fullyAllocatedCount, true)} skipped: already fully allocated.` : ''}`,
    };
  }

  // Changes an allocation's unit, quantity, price or scheme while its item is not released, raising its quantity no
  // further than the item still needs save rounding up to a whole unit; a new unit must be one the supplier sells the item
  // in where the site's rules require supplier items, and for an item the site has blocked buying only without raising
  // its quantity
  async update(dto: UpdatePurchaseAllocationDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const allocation = await this.allocationsRepository.findOnPurchaseOrThrow(purchase.id, dto.allocationId);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, allocation.purchaseItemId);
    const supplier = await this.suppliersService.findByIdOrThrow(allocation.supplierId);
    const uomId = dto.uomId ?? allocation.uomId;
    if (uomId !== allocation.uomId) {
      await this.purchasingRulesService.assertSourced(
        supplier.id,
        purchase.siteId,
        [{ inventoryItemId: item.inventoryItemId, uomId }],
        'uomId',
      );
    }
    const need = await this.needOf(item, uomId);
    const quantity = this.quantityIn(need, dto.primaryQty ?? allocation.primaryUomQty);
    if (new Decimal(quantity.primaryUomQty).gt(allocation.primaryUomQty)) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite([item.inventoryItemId], 'primaryQty', purchase.siteId);
    }

    await this.allocationsService.update(
      await this.contextOf(purchase, item, supplier),
      allocation,
      dto,
      quantity,
      need,
    );
    return {
      success: true,
      message: `Allocation of "${item.inventoryItemName}" updated on "${purchase.purchaseNumber}".`,
    };
  }

  // Returns one page of a purchase item's allocations, each with its supplier, where it stands and whether it may still
  // change
  async findForItemTable(
    id: string,
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemAllocationRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const [page, ratios] = await Promise.all([
      this.allocationsService.findForItemTable(purchase.id, itemId, state),
      this.purchaseItemsRepository.findDisplayUnitRatiosOrThrow(purchase.id, itemId),
    ]);
    return {
      result: page.result.map((row) =>
        PurchaseItemAllocationRowDto.fromRow(
          row,
          this.allocationsService.isEditable(purchase, row),
          this.uomConversionsService.toDisplayUomQuantities(
            {
              primaryUomQty: row.primaryUomQty,
              orderedPrimaryQty: Number(row.progress.ordered),
              receivedPrimaryQty: Number(row.progress.received),
              invoicedPrimaryQty: Number(row.progress.invoiced),
            },
            ratios,
          ),
        ),
      ),
      count: page.count,
    };
  }

  // Removes an allocation while its item is not released
  async delete(id: string, allocationId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const allocation = await this.allocationsRepository.findOnPurchaseOrThrow(purchase.id, allocationId);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, allocation.purchaseItemId);
    const supplier = await this.suppliersService.findByIdOrThrow(allocation.supplierId);
    await this.allocationsService.remove(await this.contextOf(purchase, item, supplier), allocation);
    return { success: true, message: `Allocation removed from "${purchase.purchaseNumber}".` };
  }

  // Gathers what caps an allocation of the item in the unit: the item's need and one unit's primary quantity, with the
  // names a refusal quotes, and that quantity exactly for converting into the unit
  private async needOf(item: PurchaseItemRow, uomId: string): Promise<AllocationNeed & { unitSize: Decimal }> {
    const [factors, [unit]] = await Promise.all([
      this.uomConversionsService.resolveFactors([{ inventoryItemId: item.inventoryItemId, uomId }]),
      this.uomConversionsService.findUnitRatios(item.inventoryItemId, item.primaryUomId, [uomId]),
    ]);
    const unitSize = factors.get(item.inventoryItemId, uomId);
    if (!unit || !unitSize) {
      throw new BadRequestException({
        label: 'Unit Not Convertible',
        detail: `"${item.inventoryItemName}" has no conversion to ${item.primaryUomSymbol} for this unit.`,
        errors: [{ field: 'uomId', message: `No conversion to ${item.primaryUomSymbol}` }],
      });
    }
    return {
      inventoryItemName: item.inventoryItemName,
      primaryQty: item.primaryQty,
      primaryUomSymbol: item.primaryUomSymbol,
      unitPrimaryQty: unitSize.toDecimalPlaces(3).toNumber(),
      uomSymbol: unit.symbol,
      unitSize,
    };
  }

  // Expresses the quantity in the unit it is ordered in by the unit's exact size, refusing one that does not come to an
  // exact number of that unit at the 3 places quantities keep
  private quantityIn(need: AllocationNeed & { unitSize: Decimal }, primaryUomQty: number): AllocationQuantity {
    const exact = new Decimal(primaryUomQty).dividedBy(need.unitSize);
    const uomQty = exact.toDecimalPlaces(3);
    if (!uomQty.eq(exact)) {
      throw new BadRequestException({
        label: 'Inexact Quantity',
        detail: `${primaryUomQty} ${need.primaryUomSymbol} of "${need.inventoryItemName}" does not come to an exact number of ${need.uomSymbol}.`,
        errors: [{ field: 'primaryQty', message: `Not an exact number of ${need.uomSymbol}` }],
      });
    }
    return { uomQty: uomQty.toNumber(), primaryUomQty };
  }

  // Gathers what an allocation change is checked against: the purchase, the item and its release, the supplier, whether
  // its invoice prices it at the purchase's site and its currencies; the supplier must be actively enrolled there
  private async contextOf(
    purchase: PurchaseRow,
    item: Pick<PurchaseItemRow, 'id' | 'releasedAt'>,
    supplier: Supplier,
  ): Promise<AllocationContext> {
    const snapshot = this.supplierEnrollmentsService.requireActiveSnapshot(
      await this.supplierEnrollmentsService.findPurchasingSnapshot(supplier.id, purchase.siteId),
    );
    return {
      purchase,
      item,
      supplierId: supplier.id,
      allowsUnpriced: PurchaseOrdersDomainService.allowsUnpriced(snapshot.purchaseType),
      supplierCurrencies: supplier.currencyCodes,
    };
  }
}
