import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import {
  type CreateQuantParams,
  InventoryItemQuantsDomainService,
} from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { valueAt } from '@domain/inventory-item-sites/services/valuation-math';
import { StockAdjustmentLineItemsDomainRepository } from '@domain/stock-adjustment-line-items/repositories/stock-adjustment-line-items.repository';
import type { StockAdjustmentLineWithRefs } from '@domain/stock-adjustment-lines/repositories/stock-adjustment-lines.repository';
import { StockAdjustmentLinesDomainRepository } from '@domain/stock-adjustment-lines/repositories/stock-adjustment-lines.repository';
import { StockAdjustmentLinesDomainService } from '@domain/stock-adjustment-lines/services/stock-adjustment-lines.service';
import { StockAdjustmentLotsDomainRepository } from '@domain/stock-adjustment-lots/repositories/stock-adjustment-lots.repository';
import { type StockAdjustmentDto } from '@domain/stock-adjustments/dto/entity/stock-adjustment.dto';
import type { StockAdjustmentCountsDto } from '@domain/stock-adjustments/dto/entity/stock-adjustment-counts.dto';
import { StockAdjustmentsDomainRepository } from '@domain/stock-adjustments/repositories/stock-adjustments.repository';
import { StockAdjustmentsDomainService } from '@domain/stock-adjustments/services/stock-adjustments.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  type InventoryTracking,
  InventoryTrackingValues,
  type StockAdjustment,
  type StockAdjustmentLineItem,
  type StockAdjustmentLot,
  StockAdjustmentStatusValues,
  type StockAdjustmentType,
  StockAdjustmentTypeValues,
} from '@/db/schema';
import { StockAdjustmentsLotsService } from '../../lots/services/stock-adjustments-lots.service';
import type { StockAdjustmentWithDisplayDto } from '../dto/entity/stock-adjustment-with-display.dto';

@Injectable()
export class StockAdjustmentsService {
  private readonly logger = new Logger(StockAdjustmentsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: StockAdjustmentsDomainRepository,
    private readonly linesRepository: StockAdjustmentLinesDomainRepository,
    private readonly lineItemsRepository: StockAdjustmentLineItemsDomainRepository,
    private readonly lotsRepository: StockAdjustmentLotsDomainRepository,
    private readonly lotsService: StockAdjustmentsLotsService,
    private readonly linesService: StockAdjustmentLinesDomainService,
    private readonly batchesService: InventoryItemQuantsDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly adjustmentsService: StockAdjustmentsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly itemValuationService: ItemValuationDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Creates an adjustment for an item the site carries
  async create(data: {
    inventoryItemId: string;
    type: StockAdjustmentType;
    reason: string;
    unitCost?: bigint | null;
  }): Promise<CreateResponseDto<StockAdjustmentWithDisplayDto>> {
    await this.inventoryItemSitesRepository.isAddedToSite([data.inventoryItemId], 'inventoryItemId');
    const created = await this.adjustmentsService.create(data);
    return { ...created, data: this.withDisplay(created.data) };
  }

  // Changes a draft adjustment's reason or unit cost
  async update(
    id: string,
    data: { reason?: string; unitCost?: bigint | null },
    leCurrencyCode?: string,
  ): Promise<StockAdjustmentWithDisplayDto> {
    return this.withDisplay(await this.adjustmentsService.updateAdjustment(id, data, leCurrencyCode));
  }

  async publish(id: string, leCurrencyCode: string): Promise<StockAdjustmentWithDisplayDto> {
    const adjustment = await this.repository.findByIdWithItem(id);
    if (!adjustment) throw new NotFoundException('Stock adjustment not found.');
    if (adjustment.status !== StockAdjustmentStatusValues.DRAFT) {
      throw new BadRequestException('Only DRAFT adjustments can be published.');
    }
    await this.inventoryItemSitesRepository.isAddedToSite(
      [adjustment.inventoryItemId],
      'inventoryItemId',
      adjustment.siteId,
    );

    const unitCostMinor = adjustment.unitCost == null ? null : BigInt(adjustment.unitCost as unknown as string);
    if (adjustment.type === StockAdjustmentTypeValues.OPENING_STOCK && (unitCostMinor == null || unitCostMinor <= 0n)) {
      throw new BadRequestException('Opening stock requires a unit cost before publishing.');
    }

    const linesCount = await this.linesRepository.countByAdjustmentId(id);
    if (linesCount === 0) {
      throw new BadRequestException('Cannot publish an adjustment with no lines.');
    }

    const tracking = adjustment.inventoryItemTracking;

    // For serial-bearing lines: validate balance (count of line_items === line.uomQty)
    if (tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL) {
      const validation = await this.linesService.getPublishValidation(id);
      if (!validation.valid) {
        throw new BadRequestException(
          `Line items mismatch in ${pluralize('line', validation.invalidLinesCount, true)}.`,
        );
      }
    }

    const lines = await this.linesRepository.findByAdjustmentId(id);
    const allLineItems = await this.lineItemsRepository.findByAdjustmentId(id);
    const lineItemsByLineId = _.groupBy(allLineItems, (li) => li.stockAdjustmentLineId);

    const lots =
      adjustment.type === StockAdjustmentTypeValues.OPENING_STOCK &&
      (tracking === InventoryTrackingValues.LOT || tracking === InventoryTrackingValues.LOT_SERIAL)
        ? await this.lotsRepository.findByAdjustmentId(id)
        : [];

    if (lots.length > 0) {
      const existingLines = await this.linesRepository.findByAdjustmentId(id);
      const usedLotIds = new Set(existingLines.map((l) => l.stockAdjustmentLotId).filter(Boolean));
      const emptyLotCount = lots.filter((lot) => !usedLotIds.has(lot.id)).length;
      if (emptyLotCount > 0) {
        throw new BadRequestException(
          `${pluralize('lot', emptyLotCount, true)} have no lines. Remove them or add lines before publishing.`,
        );
      }
    }

    await this.database.runInTransaction(async () => {
      // Phase A: resolve lots (OPENING_STOCK, lot/item tracking) → create inventory_item_lots, set resolvedLotId
      for (const lot of lots) {
        await this.lotsService.resolveInventoryLot(adjustment.inventoryItemId, lot.id, leCurrencyCode);
      }

      const resolvedLots =
        adjustment.type === StockAdjustmentTypeValues.OPENING_STOCK &&
        (tracking === InventoryTrackingValues.LOT || tracking === InventoryTrackingValues.LOT_SERIAL)
          ? await this.lotsRepository.findByAdjustmentId(id)
          : lots;

      // Phase B: process each line
      for (const line of lines) {
        const lineItems = lineItemsByLineId[line.id] ?? [];
        if (adjustment.type === StockAdjustmentTypeValues.OPENING_STOCK) {
          // unitCostMinor is non-null for OPENING_STOCK (validated above).
          await this.publishRegisterLine(
            id,
            adjustment,
            tracking,
            line,
            lineItems,
            resolvedLots,
            leCurrencyCode,
            unitCostMinor as bigint,
          );
        } else {
          await this.publishChangeLine(id, adjustment, tracking, line, lineItems, leCurrencyCode);
        }
      }

      await this.repository.updateStatus(id, StockAdjustmentStatusValues.PUBLISHED, new Date());
    });

    this.logger.log(`Published adjustment ${id} (${adjustment.type}, ${linesCount} lines)`);
    return this.findById(id, leCurrencyCode);
  }

  // Returns one adjustment with its total also in the item's display unit
  async findById(id: string, leCurrencyCode?: string): Promise<StockAdjustmentWithDisplayDto> {
    return this.withDisplay(await this.adjustmentsService.findById(id, leCurrencyCode));
  }

  // Returns one page of adjustments for the data table
  async table(
    state: TableState,
    leCurrencyCode?: string,
  ): Promise<{ result: StockAdjustmentWithDisplayDto[]; count: number }> {
    const { result, count } = await this.adjustmentsService.findForTable(state, leCurrencyCode);
    return { result: result.map((adjustment) => this.withDisplay(adjustment)), count };
  }

  // Counts an adjustment's lines and draft lots, for its Breakdown tab
  findCounts(id: string): Promise<StockAdjustmentCountsDto> {
    return this.adjustmentsService.findCounts(id);
  }

  delete(id: string): Promise<SuccessResponseDto> {
    return this.adjustmentsService.delete(id);
  }

  // OPENING_STOCK: line carries (locationId, lot draft FK if not QUANTITY, quantity, [serials]).
  private async publishRegisterLine(
    adjustmentId: string,
    adjustment: StockAdjustment & { inventoryItemName: string },
    tracking: InventoryTracking,
    line: StockAdjustmentLineWithRefs,
    lineItems: StockAdjustmentLineItem[],
    lots: StockAdjustmentLot[],
    leCurrencyCode: string,
    unitCost: bigint,
  ): Promise<void> {
    if (!line.locationId) {
      throw new BadRequestException(`Line ${line.id} is missing locationId for OPENING_STOCK.`);
    }

    const primaryUomQty = line.primaryUomQty;

    const costProvenance = {
      unitCost,
      costCurrency: leCurrencyCode,
      sourceType: CostSourceTypeValues.STOCK_ADJUSTMENT,
      sourceId: adjustmentId,
    };

    let createParams: CreateQuantParams;
    if (tracking === InventoryTrackingValues.QUANTITY) {
      if (line.stockAdjustmentLotId) {
        throw new BadRequestException(`Line ${line.id}: lot must not be set for tracking=QUANTITY.`);
      }
      createParams = {
        inventoryItemId: adjustment.inventoryItemId,
        locationId: line.locationId,
        tracking,
        quantity: primaryUomQty,
        ...costProvenance,
      };
    } else if (tracking === InventoryTrackingValues.SERIAL) {
      if (line.stockAdjustmentLotId) {
        throw new BadRequestException(`Line ${line.id}: lot must not be set for tracking=SERIAL.`);
      }
      const serials = lineItems.map((li) => li.serialNumber);
      if (serials.length !== line.uomQty) {
        throw new BadRequestException(
          `Line ${line.id}: expected ${line.uomQty} serial numbers, got ${serials.length}.`,
        );
      }
      if (new Set(serials).size !== serials.length) {
        throw new BadRequestException(`Line ${line.id} has duplicate serial numbers.`);
      }
      createParams = {
        inventoryItemId: adjustment.inventoryItemId,
        locationId: line.locationId,
        tracking,
        quantity: serials.length,
        serialNumbers: serials,
        ...costProvenance,
      };
    } else {
      if (!line.stockAdjustmentLotId) {
        throw new BadRequestException(`Line ${line.id}: lot is required for tracking=${tracking}.`);
      }
      const lot = lots.find((l) => l.id === line.stockAdjustmentLotId);
      if (!lot) throw new BadRequestException(`Line ${line.id}: lot draft not found.`);
      // Phase A resolved each SA lot draft into an inventory_item_lots row and stamped its id onto `resolved_lot_id`.
      // createQuantScoped requires that resolved id.
      if (!lot.resolvedLotId) {
        throw new BadRequestException(`Line ${line.id}: lot draft is missing resolvedLotId (Phase A skipped).`);
      }

      if (tracking === InventoryTrackingValues.LOT) {
        createParams = {
          inventoryItemId: adjustment.inventoryItemId,
          locationId: line.locationId,
          tracking,
          quantity: primaryUomQty,
          pieces: line.packQty ?? undefined,
          lotId: lot.resolvedLotId,
          ...costProvenance,
        };
      } else {
        // tracking === LOT_SERIAL
        const serials = lineItems.map((li) => li.serialNumber);
        if (serials.length !== line.uomQty) {
          throw new BadRequestException(
            `Line ${line.id}: expected ${line.uomQty} serial numbers, got ${serials.length}.`,
          );
        }
        if (new Set(serials).size !== serials.length) {
          throw new BadRequestException(`Line ${line.id} has duplicate serial numbers.`);
        }
        createParams = {
          inventoryItemId: adjustment.inventoryItemId,
          locationId: line.locationId,
          tracking,
          quantity: serials.length,
          lotId: lot.resolvedLotId,
          serialNumbers: serials,
          ...costProvenance,
        };
      }
    }

    const openingValue = valueAt(primaryUomQty, unitCost);
    await this.itemValuationService.applyReceipt(
      {
        inventoryItemId: adjustment.inventoryItemId,
        siteId: adjustment.siteId,
        sourceType: CostSourceTypeValues.STOCK_ADJUSTMENT,
        sourceId: adjustmentId,
      },
      primaryUomQty,
      openingValue,
      { landed: false },
    );
    const { quant } = await this.batchesService.createQuantScoped(createParams);

    await this.ledgerService.createEntry({
      inventoryItemId: adjustment.inventoryItemId,
      type: InventoryItemLedgerTypeValues.OPENING_STOCK,
      quantity: primaryUomQty,
      packQty: line.packQty,
      value: openingValue,
      referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_ADJUSTMENT,
      referenceId: adjustmentId,
      notes: adjustment.reason ?? null,
    });

    await this.linesRepository.setResolvedQuant(line.id, quant.id);
  }

  // Deduct/CORRECTION: line carries (quantId, quantity, [serials]).
  private async publishChangeLine(
    adjustmentId: string,
    adjustment: StockAdjustment & { inventoryItemName: string },
    tracking: InventoryTracking,
    line: StockAdjustmentLineWithRefs,
    lineItems: StockAdjustmentLineItem[],
    leCurrencyCode: string,
  ): Promise<void> {
    if (!line.quantId) {
      throw new BadRequestException(`Line ${line.id} is missing quantId for ${adjustment.type} adjustment.`);
    }
    if (await this.quantsRepository.isInTransit(line.quantId)) {
      throw new BadRequestException({
        label: 'Stock In Transit',
        detail: "Stock in transit between sites can't be adjusted; receive it or write it off on its stock transfer.",
        errors: [{ field: 'quantId', message: 'Stock in transit' }],
      });
    }

    const isDeduct = this.isDeductType(adjustment.type);
    let signedDelta: number;
    let batchValueDelta: bigint;
    const pieces = line.packQty === null ? undefined : isDeduct ? -Math.abs(line.packQty) : line.packQty;

    if (tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL) {
      const serials = lineItems.map((li) => li.serialNumber);
      if (serials.length !== line.uomQty) {
        throw new BadRequestException(`Line ${line.id}: expected ${line.uomQty} serials, got ${serials.length}.`);
      }
      const { valueDelta } = await this.batchesService.adjustQuantScoped(line.quantId, { tracking, serials });
      signedDelta = isDeduct ? -serials.length : serials.length;
      batchValueDelta = valueDelta;
    } else {
      // Snapshot of line qty in the item's primary UOM, computed at create/update time.
      const primaryUomQty = line.primaryUomQty;
      const delta = isDeduct ? -Math.abs(primaryUomQty) : primaryUomQty;
      if (pieces !== undefined) await this.assertPiecesHeld(line, delta, pieces);
      const { valueDelta } = await this.batchesService.adjustQuantScoped(line.quantId, { tracking, delta, pieces });
      signedDelta = delta;
      batchValueDelta = valueDelta;
    }

    // What left is taken out of the item's valuation at the site, what was found goes in, and a write-off is what left
    const source = {
      inventoryItemId: adjustment.inventoryItemId,
      siteId: adjustment.siteId,
      sourceType: CostSourceTypeValues.STOCK_ADJUSTMENT,
      sourceId: adjustmentId,
    };
    const batchValue = batchValueDelta < 0n ? -batchValueDelta : batchValueDelta;
    const value =
      signedDelta < 0
        ? await this.itemValuationService.applyIssue(source, -signedDelta, batchValue)
        : await this.itemValuationService.applyReturn(source, signedDelta, batchValue);
    if (isDeduct && value > 0n) await this.linesRepository.setWriteOff(line.id, value, leCurrencyCode);

    await this.ledgerService.createEntry({
      inventoryItemId: adjustment.inventoryItemId,
      type: InventoryItemLedgerTypeValues.ADJUSTMENT,
      quantity: signedDelta,
      packQty: pieces,
      value: signedDelta < 0 ? -value : value,
      referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_ADJUSTMENT,
      referenceId: adjustmentId,
      notes: `${adjustment.type}: ${adjustment.reason ?? ''}`,
    });

    await this.linesRepository.setResolvedQuant(line.id, line.quantId);
  }

  // Refuses a change that no longer fits the stock it was entered for: pieces gone since, or whole pieces left weighing
  // nothing
  private async assertPiecesHeld(line: StockAdjustmentLineWithRefs, delta: number, pieces: number): Promise<void> {
    const quant = line.quantId ? await this.quantsRepository.findByIdWithRefs(line.quantId) : undefined;
    if (!quant || quant.packQty === null) return;
    const quantityLeft = new Decimal(quant.quantity).plus(delta);
    const piecesLeft = quant.packQty + pieces;
    if (piecesLeft >= 0 && (piecesLeft === 0 ? quantityLeft.isZero() : quantityLeft.gt(0))) return;
    throw new ConflictException({
      label: 'Stock Has Changed',
      detail: `The stock now holds ${pluralize('piece', quant.packQty, true)} at ${quant.quantity}, so this change no longer fits it. Edit the line and publish again.`,
      errors: [{ field: 'quantId', message: 'Stock has changed' }],
    });
  }

  private isDeductType(type: StockAdjustmentType): boolean {
    return (
      [
        StockAdjustmentTypeValues.WASTE,
        StockAdjustmentTypeValues.DAMAGE,
        StockAdjustmentTypeValues.THEFT,
        StockAdjustmentTypeValues.EXPIRED,
      ] as readonly StockAdjustmentType[]
    ).includes(type);
  }

  // Swaps an adjustment's display-unit ratios for its total expressed in the display unit; a just-created adjustment
  // has no lines and so no total to express
  private withDisplay({ displayUnitRatios, ...adjustment }: StockAdjustmentDto): StockAdjustmentWithDisplayDto {
    return {
      ...adjustment,
      display: {
        totalQuantity: displayUnitRatios
          ? this.uomConversionsService.toDisplayUomQuantity(adjustment.totalQuantity, displayUnitRatios)
          : null,
      },
    };
  }
}
