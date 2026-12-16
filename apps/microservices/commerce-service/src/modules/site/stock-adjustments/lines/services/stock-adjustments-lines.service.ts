import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { InventoryItemsDomainRepository } from '@domain/inventory-items/repositories/inventory-items.repository';
import { LocationsDomainRepository } from '@domain/locations/repositories/locations.repository';
import type { StockAdjustmentLineDto } from '@domain/stock-adjustment-lines/dto/entity/stock-adjustment-line.dto';
import { StockAdjustmentLinesDomainService } from '@domain/stock-adjustment-lines/services/stock-adjustment-lines.service';
import { StockAdjustmentLotsDomainRepository } from '@domain/stock-adjustment-lots/repositories/stock-adjustment-lots.repository';
import { StockAdjustmentsDomainRepository } from '@domain/stock-adjustments/repositories/stock-adjustments.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InventoryTrackingValues } from '@/db/schema';
import type { StockAdjustmentLineWithDisplayDto } from '../dto/entity/stock-adjustment-line-with-display.dto';

// App-layer orchestrator for stock-adjustment line writes that need inventory-aggregate awareness.
@Injectable()
export class StockAdjustmentsLinesService {
  private readonly logger = new Logger(StockAdjustmentsLinesService.name);

  constructor(
    private readonly linesService: StockAdjustmentLinesDomainService,
    private readonly adjustmentsRepository: StockAdjustmentsDomainRepository,
    private readonly lotsRepository: StockAdjustmentLotsDomainRepository,
    private readonly inventoryItemsRepository: InventoryItemsDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly locationsRepository: LocationsDomainRepository,
  ) {}

  async addOpeningLine(
    adjustmentId: string,
    data: {
      locationId: string;
      stockAdjustmentLotId?: string | null;
      uomQty: number;
      uomId: string;
    },
  ): Promise<CreateResponseDto<StockAdjustmentLineWithDisplayDto>> {
    const t0 = Date.now();
    this.logger.log(`addOpeningLine — adjustment: ${adjustmentId}, uomId: ${data.uomId}, qty: ${data.uomQty}`);

    const adjustment = await this.getAdjustmentContext(adjustmentId);
    this.logger.log(`addOpeningLine [getAdjustmentContext] ${Date.now() - t0}ms`);

    await this.refuseTransitLocation(data.locationId);

    await this.validateUomId(adjustment, data.uomId);
    this.logger.log(`addOpeningLine [validateUomId] ${Date.now() - t0}ms`);

    const primaryUomQty = await this.uomConversionsService.toPrimaryUomQuantity(
      adjustment.inventoryItemId,
      data.uomId,
      data.uomQty,
    );
    this.logger.log(`addOpeningLine [toPrimaryUomQuantity] ${Date.now() - t0}ms`);

    if (data.stockAdjustmentLotId) {
      await this.validateLotOwnership(adjustmentId, data.stockAdjustmentLotId);
      this.logger.log(`addOpeningLine [validateLotOwnership] ${Date.now() - t0}ms`);
    }

    await this.inventoryItemSitesRepository.isAddedToSite(
      [adjustment.inventoryItemId],
      'inventoryItemId',
      adjustment.siteId,
    );
    const line = await this.linesService.addOpeningLine(adjustment, { ...data, primaryUomQty });
    this.logger.log(`addOpeningLine [linesService.addOpeningLine] ${Date.now() - t0}ms`);

    return {
      success: true,
      message: `Line added to adjustment "${adjustment.code}" successfully.`,
      data: this.withDisplay(line),
    };
  }

  async addChangeLine(
    adjustmentId: string,
    data: {
      quantId: string;
      uomQty: number;
      uomId: string;
    },
  ): Promise<CreateResponseDto<StockAdjustmentLineWithDisplayDto>> {
    this.logger.log(`addChangeLine — adjustment: ${adjustmentId}, uomId: ${data.uomId}, qty: ${data.uomQty}`);
    const adjustment = await this.getAdjustmentContext(adjustmentId);
    await this.refuseTransitQuant(data.quantId);
    await this.validateUomId(adjustment, data.uomId);
    const primaryUomQty = await this.uomConversionsService.toPrimaryUomQuantity(
      adjustment.inventoryItemId,
      data.uomId,
      data.uomQty,
    );
    await this.inventoryItemSitesRepository.isAddedToSite(
      [adjustment.inventoryItemId],
      'inventoryItemId',
      adjustment.siteId,
    );
    const line = await this.linesService.addChangeLine(adjustment, { ...data, primaryUomQty });
    return {
      success: true,
      message: `Line added to adjustment "${adjustment.code}" successfully.`,
      data: this.withDisplay(line),
    };
  }

  async updateOpeningLine(
    adjustmentId: string,
    lineId: string,
    data: {
      locationId?: string;
      stockAdjustmentLotId?: string | null;
      uomQty?: number;
      uomId?: string;
    },
  ): Promise<SuccessResponseDto> {
    this.logger.log(`updateOpeningLine — adjustment: ${adjustmentId}, line: ${lineId}`);
    const adjustment = await this.getAdjustmentContext(adjustmentId);
    if (data.locationId) await this.refuseTransitLocation(data.locationId);

    if (data.stockAdjustmentLotId) {
      await this.validateLotOwnership(adjustmentId, data.stockAdjustmentLotId);
    }

    if (data.uomId) await this.validateUomId(adjustment, data.uomId);

    const primaryUomQty = await this.recomputePrimaryQtyForUpdate(
      adjustment.inventoryItemId,
      adjustmentId,
      lineId,
      data,
    );

    await this.linesService.updateOpeningLine(adjustment, lineId, { ...data, primaryUomQty });

    return { success: true, message: 'Line updated successfully.' };
  }

  async updateChangeLine(
    adjustmentId: string,
    lineId: string,
    data: {
      quantId?: string;
      uomQty?: number;
      uomId?: string;
    },
  ): Promise<SuccessResponseDto> {
    this.logger.log(`updateChangeLine — adjustment: ${adjustmentId}, line: ${lineId}`);
    const adjustment = await this.getAdjustmentContext(adjustmentId);
    if (data.quantId) await this.refuseTransitQuant(data.quantId);

    if (data.uomId) await this.validateUomId(adjustment, data.uomId);

    const primaryUomQty = await this.recomputePrimaryQtyForUpdate(
      adjustment.inventoryItemId,
      adjustmentId,
      lineId,
      data,
    );

    await this.linesService.updateChangeLine(adjustment, lineId, { ...data, primaryUomQty });

    return { success: true, message: 'Line updated successfully.' };
  }

  // Returns one line of an adjustment
  async findById(adjustmentId: string, lineId: string): Promise<StockAdjustmentLineWithDisplayDto> {
    return this.withDisplay(await this.linesService.findById(adjustmentId, lineId));
  }

  // Returns one page of an adjustment's lines, optionally only those of one lot
  async findForTable(
    adjustmentId: string,
    state: TableState,
    lotId?: string,
  ): Promise<{ result: StockAdjustmentLineWithDisplayDto[]; count: number }> {
    const { result, count } = await this.linesService.findForTable(adjustmentId, state, lotId);
    return { result: result.map((line) => this.withDisplay(line)), count };
  }

  // Returns every line of an adjustment
  async findByAdjustmentId(adjustmentId: string): Promise<StockAdjustmentLineWithDisplayDto[]> {
    const lines = await this.linesService.findByAdjustmentId(adjustmentId);
    return lines.map((line) => this.withDisplay(line));
  }

  // Removes a line from a DRAFT adjustment — fetches the adjustment context then delegates to domain
  async removeLine(adjustmentId: string, lineId: string): Promise<SuccessResponseDto> {
    this.logger.log(`removeLine — adjustment: ${adjustmentId}, line: ${lineId}`);
    const adjustment = await this.getAdjustmentContext(adjustmentId);
    await this.linesService.removeLine(adjustment, lineId);
    return { success: true, message: 'Line removed successfully.' };
  }

  // Recomputes the primary-qty snapshot when either uomQty or uomId changes; returns undefined otherwise so the domain
  // update leaves the existing snapshot in place.
  private async recomputePrimaryQtyForUpdate(
    inventoryItemId: string,
    adjustmentId: string,
    lineId: string,
    data: { uomQty?: number; uomId?: string },
  ): Promise<number | undefined> {
    if (data.uomQty === undefined && data.uomId === undefined) return undefined;
    const existing = await this.linesService.findById(adjustmentId, lineId);
    const effectiveQty = data.uomQty ?? existing.uomQty;
    const effectiveUomId = data.uomId ?? existing.uomId;
    return this.uomConversionsService.toPrimaryUomQuantity(inventoryItemId, effectiveUomId, effectiveQty);
  }

  private async getAdjustmentContext(adjustmentId: string) {
    const adjustment = await this.adjustmentsRepository.findByIdWithItem(adjustmentId);
    if (!adjustment) throw new NotFoundException('Stock adjustment not found.');
    return adjustment;
  }

  // Refuses opening stock into a transit location: stock gets there only by being issued on a stock transfer
  private async refuseTransitLocation(locationId: string): Promise<void> {
    if (!(await this.locationsRepository.isTransit(locationId))) return;
    throw new BadRequestException({
      label: 'Stock In Transit',
      detail:
        "Stock can't be added to the In Transit location; it arrives there only when another site issues a transfer.",
      errors: [{ field: 'locationId', message: 'In Transit location' }],
    });
  }

  // Refuses adjusting a quant in transit: it is settled by receiving or writing it off on its stock transfer
  private async refuseTransitQuant(quantId: string): Promise<void> {
    if (!(await this.quantsRepository.isInTransit(quantId))) return;
    throw new BadRequestException({
      label: 'Stock In Transit',
      detail: "Stock in transit between sites can't be adjusted; receive it or write it off on its stock transfer.",
      errors: [{ field: 'quantId', message: 'Stock in transit' }],
    });
  }

  // Verifies the given lot belongs to the specified adjustment — domain trusts tracking-type checks only
  private async validateLotOwnership(adjustmentId: string, stockAdjustmentLotId: string): Promise<void> {
    const lot = await this.lotsRepository.findById(stockAdjustmentLotId);
    if (!lot || lot.stockAdjustmentId !== adjustmentId) {
      throw new ValidationException({
        detail: 'Lot does not belong to this adjustment.',
        errors: [{ field: 'stockAdjustmentLotId', message: 'Invalid lot reference.' }],
      });
    }
  }

  // Validates that the supplied uomId is in the item's allowed set.
  private async validateUomId(
    adjustment: { inventoryItemId: string; inventoryItemUomId: string; inventoryItemTracking: string },
    uomId: string,
  ): Promise<void> {
    if (!uomId) {
      throw new ValidationException({
        detail: 'UOM is required.',
        errors: [{ field: 'uomId', message: 'UOM is required.' }],
      });
    }
    const tracking = adjustment.inventoryItemTracking;
    if (tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL) {
      if (uomId !== adjustment.inventoryItemUomId) {
        throw new ValidationException({
          detail: 'Serial-tracked items must use the primary UOM.',
          errors: [{ field: 'uomId', message: 'Serial-tracked items must use the primary UOM.' }],
        });
      }
      return;
    }
    const allowed = await this.inventoryItemsRepository.findAllowedUomIds(adjustment.inventoryItemId);
    if (!allowed.includes(uomId)) {
      throw new ValidationException({
        detail: 'Selected UOM is not allowed for this inventory item.',
        errors: [{ field: 'uomId', message: 'UOM not allowed for this item.' }],
      });
    }
  }

  // Swaps a line's display-unit ratios for its primary-unit quantities expressed in the display unit; the line's own
  // uomQty stays in the unit it was entered in
  private withDisplay({ displayUnitRatios, ...line }: StockAdjustmentLineDto): StockAdjustmentLineWithDisplayDto {
    return {
      ...line,
      display: this.uomConversionsService.toDisplayUomQuantities(
        {
          primaryUomQty: line.primaryUomQty,
          quantTotalQuantity: line.quantTotalQuantity,
          quantReservedQuantity: line.quantReservedQuantity,
          quantAvailableQuantity: line.quantAvailableQuantity,
        },
        displayUnitRatios,
      ),
    };
  }
}
