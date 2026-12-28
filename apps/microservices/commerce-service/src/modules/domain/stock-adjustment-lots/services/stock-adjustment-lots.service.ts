import type { MeasuredBatchDto } from '@domain/uom-conversions/dto/entity/measured-batch.dto';
import { Injectable, Logger } from '@nestjs/common';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationException,
} from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type InventoryTracking,
  InventoryTrackingValues,
  type StockAdjustmentLot,
  type StockAdjustmentStatus,
  StockAdjustmentStatusValues,
  type StockAdjustmentType,
  StockAdjustmentTypeValues,
} from '@/db/schema';
import { StockAdjustmentLotDto } from '../dto/entity/stock-adjustment-lot.dto';
import { StockAdjustmentLotDetailDto } from '../dto/entity/stock-adjustment-lot-detail.dto';
import type { StockAdjustmentTreeLotNode } from '../dto/entity/stock-adjustment-tree.dto';
import { StockAdjustmentLotsDomainRepository } from '../repositories/stock-adjustment-lots.repository';

interface AdjustmentContext {
  id: string;
  status: StockAdjustmentStatus;
  type: StockAdjustmentType;
  inventoryItemTracking: InventoryTracking;
}

@Injectable()
export class StockAdjustmentLotsDomainService {
  private readonly logger = new Logger(StockAdjustmentLotsDomainService.name);

  constructor(private readonly repository: StockAdjustmentLotsDomainRepository) {}

  async addLot(
    adjustment: AdjustmentContext,
    data: { lotNumber: string; manufacturingDate?: string | null; expiryDate: string; mrp?: bigint | null },
    size: MeasuredBatchDto | null,
  ): Promise<CreateResponseDto<{ id: string; lotNumber: string }>> {
    if (adjustment.status !== StockAdjustmentStatusValues.DRAFT) {
      throw new BadRequestException('Lots can only be added to DRAFT adjustments.');
    }
    if (adjustment.type !== StockAdjustmentTypeValues.OPENING_STOCK) {
      throw new BadRequestException('Lots are only allowed on OPENING_STOCK adjustments.');
    }
    if (
      adjustment.inventoryItemTracking === InventoryTrackingValues.QUANTITY ||
      adjustment.inventoryItemTracking === InventoryTrackingValues.SERIAL
    ) {
      throw new BadRequestException(`Items with tracking=${adjustment.inventoryItemTracking} cannot have lots.`);
    }

    const lotNumber = data.lotNumber;
    if (!lotNumber) {
      throw new ValidationException({
        detail: 'Lot number is required.',
        errors: [{ field: 'lotNumber', message: 'Lot number is required.' }],
      });
    }

    // Reject duplicates within this adjustment (DB also enforces via unique constraint, but we want a clean error)
    const existing = await this.repository.findByAdjustmentIdAndNumber(adjustment.id, lotNumber);
    if (existing) {
      throw new ValidationException({
        detail: `Lot "${lotNumber}" is already on this adjustment.`,
        errors: [{ field: 'lotNumber', message: 'Lot already added to this adjustment.' }],
      });
    }

    this.validateDateOrder(data.manufacturingDate ?? null, data.expiryDate);

    const created = await this.repository.create({
      stockAdjustmentId: adjustment.id,
      lotNumber,
      manufacturingDate: data.manufacturingDate,
      expiryDate: data.expiryDate,
      mrp: data.mrp,
      ...size,
    });

    this.logger.log(`Added lot ${lotNumber} to adjustment ${adjustment.id}`);

    return {
      success: true,
      message: `Lot "${lotNumber}" added successfully.`,
      data: { id: created.id, lotNumber: created.lotNumber },
    };
  }

  async updateLot(
    adjustment: { id: string; status: StockAdjustmentStatus },
    lotId: string,
    data: { lotNumber?: string; manufacturingDate?: string | null; expiryDate?: string; mrp?: bigint | null },
    size: MeasuredBatchDto | undefined,
  ): Promise<StockAdjustmentLotDto> {
    if (adjustment.status !== StockAdjustmentStatusValues.DRAFT) {
      throw new BadRequestException('Lots can only be updated on DRAFT adjustments.');
    }

    const existing = await this.ensureLotBelongsToAdjustment(adjustment.id, lotId);

    if (data.lotNumber !== undefined && data.lotNumber !== existing.lotNumber) {
      const trimmed = data.lotNumber;
      if (!trimmed) {
        throw new ValidationException({
          detail: 'Lot number cannot be empty.',
          errors: [{ field: 'lotNumber', message: 'Lot number is required.' }],
        });
      }
      const dup = await this.repository.findByAdjustmentIdAndNumber(adjustment.id, trimmed);
      if (dup && dup.id !== lotId) {
        throw new ValidationException({
          detail: `Lot "${trimmed}" is already on this adjustment.`,
          errors: [{ field: 'lotNumber', message: 'Lot already on this adjustment.' }],
        });
      }
    }

    const effectiveMfgDate = data.manufacturingDate !== undefined ? data.manufacturingDate : existing.manufacturingDate;
    const effectiveExpiryDate = data.expiryDate !== undefined ? data.expiryDate : existing.expiryDate;
    this.validateDateOrder(effectiveMfgDate, effectiveExpiryDate);

    const lots = await this.repository.findByAdjustmentId(adjustment.id);
    const hasLines = lots.some((lot) => lot.id === lotId && lot.linesCount > 0);
    if (size && hasLines) this.assertSizeKept(existing, size);

    await this.repository.update(lotId, { ...data, ...size });

    const rowsWithStats = await this.repository.findByAdjustmentId(adjustment.id);
    const refreshed = rowsWithStats.find((r) => r.id === lotId);
    if (!refreshed) throw new NotFoundException('Lot not found after update.');
    return StockAdjustmentLotDto.from(refreshed);
  }

  // Lists all lots for an adjustment — existence check is the app-layer's responsibility
  async listByAdjustment(adjustmentId: string): Promise<StockAdjustmentLotDto[]> {
    const rows = await this.repository.findByAdjustmentId(adjustmentId);
    return rows.map(StockAdjustmentLotDto.from);
  }

  // Returns a single lot's detail (stats + already-used location ids + line ids).
  async getLotDetail(adjustmentId: string, lotId: string): Promise<StockAdjustmentLotDetailDto> {
    const row = await this.repository.findLotDetail(lotId);
    if (!row || row.stockAdjustmentId !== adjustmentId) {
      throw new NotFoundException('Stock adjustment lot not found.');
    }
    return StockAdjustmentLotDetailDto.from(row);
  }

  // Returns lots with their lines as nested children — for the OPENING+serial tree UI.
  async findTreeForAdjustment(adjustmentId: string): Promise<StockAdjustmentTreeLotNode[]> {
    return this.repository.findTreeNodesByAdjustmentId(adjustmentId);
  }

  async removeLot(
    adjustment: { id: string; status: StockAdjustmentStatus },
    lotId: string,
  ): Promise<SuccessResponseDto> {
    if (adjustment.status !== StockAdjustmentStatusValues.DRAFT) {
      throw new BadRequestException('Lots can only be deleted from DRAFT adjustments.');
    }
    const existing = await this.ensureLotBelongsToAdjustment(adjustment.id, lotId);
    await this.repository.delete(lotId);
    this.logger.log(`Deleted lot ${existing.lotNumber} from adjustment ${adjustment.id}`);
    return { success: true, message: `Lot "${existing.lotNumber}" deleted successfully.` };
  }

  // Rejects another size for a lot whose lines hold pieces of the size it has
  private assertSizeKept(lot: StockAdjustmentLot, size: MeasuredBatchDto): void {
    const { uomQty, primaryUomQty } = lot;
    if (uomQty === size.uomQty && primaryUomQty === size.primaryUomQty) return;
    throw new ConflictException({
      label: 'Lot Has Lines',
      detail: `Lot "${lot.lotNumber}" is already on lines worked out from its size. Remove those lines first.`,
      errors: [{ field: 'size.primaryUomQty', message: 'Remove its lines first' }],
    });
  }

  private async ensureLotBelongsToAdjustment(adjustmentId: string, lotId: string) {
    const lot = await this.repository.findById(lotId);
    if (!lot || lot.stockAdjustmentId !== adjustmentId) {
      throw new NotFoundException('Stock adjustment lot not found.');
    }
    return lot;
  }

  private validateDateOrder(manufacturingDate: string | null | undefined, expiryDate: string): void {
    if (!manufacturingDate) return;
    if (new Date(expiryDate) <= new Date(manufacturingDate)) {
      throw new ValidationException({
        detail: 'Expiry date must be after manufacturing date.',
        errors: [{ field: 'expiryDate', message: 'Expiry date must be after manufacturing date.' }],
      });
    }
  }
}
