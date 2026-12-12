import { InventoryItemLotsDomainService } from '@domain/inventory-item-lots/services/inventory-item-lots.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { StockTransferDto } from '@domain/stock-transfers/dto/entity/stock-transfer.dto';
import type { CreateStockTransferDto } from '@domain/stock-transfers/dto/request/create-stock-transfer.dto';
import type { UpdateStockTransferStatusDto } from '@domain/stock-transfers/dto/request/update-stock-transfer-status.dto';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import {
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  StockTransferStatusValues,
} from '@/db/schema';
import type { StockTransferRowWithDisplayDto } from '../dto/entity/stock-transfer-row-with-display.dto';

@Injectable()
export class StockTransfersService {
  private readonly logger = new Logger(StockTransfersService.name);

  constructor(
    private readonly stockTransfersService: StockTransfersDomainService,
    private readonly batchesService: InventoryItemQuantsDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly lotsService: InventoryItemLotsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Requests a transfer of an item's stock from one site to another
  create(data: CreateStockTransferDto): Promise<StockTransferDto> {
    return this.stockTransfersService.create(data);
  }

  // Updates transfer status, handling batch operations for IN_TRANSIT and RECEIVED transitions.
  async updateStatus(
    id: string,
    data: Omit<UpdateStockTransferStatusDto, 'id'>,
  ): Promise<{ success: boolean; message: string }> {
    const { transfer, currentStatus, newStatus } = await this.stockTransfersService.prepareStatusUpdate(id, data);

    // On IN_TRANSIT: deduct from source batch
    if (newStatus === StockTransferStatusValues.IN_TRANSIT && currentStatus === StockTransferStatusValues.REQUESTED) {
      if (data.fromBatchId) {
        await this.batchesService.adjustQuant({
          quantId: data.fromBatchId,
          quantity: -transfer.quantity,
          type: InventoryItemLedgerTypeValues.TRANSFER_OUT,
          referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
          referenceId: id,
          notes: `Transfer out to location ${data.toLocationId}`,
        });
      }
    }

    // On RECEIVED: create new batch in destination location, preserving source lot identity + cost
    if (newStatus === StockTransferStatusValues.RECEIVED) {
      if (!data.fromBatchId) {
        throw new BadRequestException('A source quant is required to receive a stock transfer.');
      }
      await this.inventoryItemSitesRepository.isAddedToSite(
        [transfer.inventoryItemId],
        'toLocationId',
        transfer.toSiteId,
      );

      // Preserve the source quant's cost on the destination quant — a transfer does not change cost.
      const sourceQuant = await this.quantsRepository.findById(data.fromBatchId);
      if (!sourceQuant) {
        throw new BadRequestException('Source quant for the transfer was not found.');
      }
      const unitCost = BigInt(sourceQuant.unitCost?.toString() ?? '0');

      let lotId: string | undefined;
      // Load the source lot to preserve its identity at the destination
      const sourceLot = await this.batchesService.loadLotByQuantId(data.fromBatchId);
      if (sourceLot) {
        // findOrCreateLot ensures the lot exists for this item in the destination site
        const lot = await this.lotsService.findOrCreateLot({
          inventoryItemId: transfer.inventoryItemId,
          lotNumber: sourceLot.lotNumber,
          manufacturingDate: sourceLot.manufacturingDate ?? null,
          expiryDate: sourceLot.expiryDate ?? '',
        });
        lotId = lot.id;
      }

      await this.batchesService.createQuant({
        inventoryItemId: transfer.inventoryItemId,
        locationId: data.toLocationId,
        quantity: transfer.quantity,
        unitCost,
        costCurrency: sourceQuant.costCurrency ?? undefined,
        lotId: lotId ?? null,
        supplierId: sourceQuant.supplierId,
        type: InventoryItemLedgerTypeValues.TRANSFER_IN,
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: id,
        notes: `Transfer in from location ${data.fromLocationId}`,
      });
    }

    this.logger.log(`stockTransfers.updateStatus — id: ${id}, status: ${currentStatus} -> ${newStatus}`);
    return this.stockTransfersService.applyStatus(id, data);
  }

  // Returns one page of transfers, each quantity also in the item's display unit
  async findForTable(state: TableState): Promise<{ result: StockTransferRowWithDisplayDto[]; count: number }> {
    const { result, count } = await this.stockTransfersService.findForTable(state);
    return {
      result: result.map(({ displayUnitRatios, ...transfer }) => ({
        ...transfer,
        display: this.uomConversionsService.toDisplayUomQuantities({ quantity: transfer.quantity }, displayUnitRatios),
      })),
      count,
    };
  }
}
