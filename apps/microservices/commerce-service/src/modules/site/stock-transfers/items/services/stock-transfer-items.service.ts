import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { StockTransferItemRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-item-row.dto';
import type { AddStockTransferItemDto } from '@domain/stock-transfers/dto/request/add-stock-transfer-item.dto';
import type { CancelStockTransferItemDto } from '@domain/stock-transfers/dto/request/cancel-stock-transfer-item.dto';
import type { StockTransferItemRefDto } from '@domain/stock-transfers/dto/request/stock-transfer-item-ref.dto';
import type { UpdateStockTransferItemDto } from '@domain/stock-transfers/dto/request/update-stock-transfer-item.dto';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferItemsDomainService } from '@domain/stock-transfers/services/stock-transfer-items.service';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { StockTransferStatusValues } from '@/db/schema';

@Injectable()
export class StockTransferItemsService {
  private readonly logger = new Logger(StockTransferItemsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly transfersService: StockTransfersDomainService,
    private readonly itemsService: StockTransferItemsDomainService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly itemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Adds an item to a draft transfer in a unit the item can use exactly; both sites must carry it
  async add(dto: AddStockTransferItemDto, siteId: string): Promise<CreateResponseDto<{ id: string }>> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(this.transfersService.blockersOf(transfer, siteId).edit, 'Cannot Change Transfer');
    const stockQty = await this.stockQtyOf(transfer, dto.inventoryItemId, dto.uomId, dto.unitQty);
    const item = await this.itemsService.add(transfer.id, {
      inventoryItemId: dto.inventoryItemId,
      uomId: dto.uomId,
      unitQty: dto.unitQty,
      stockQty,
      neededBy: dto.neededBy,
    });
    this.logger.log(`site.stockTransfers.items.add — ${transfer.transferNumber}, item: ${dto.inventoryItemId}`);
    return { success: true, message: 'Item added.', data: { id: item.id } };
  }

  // Changes a draft transfer item's unit, quantity or needed-by date
  async update(dto: UpdateStockTransferItemDto, siteId: string): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(this.transfersService.blockersOf(transfer, siteId).edit, 'Cannot Change Transfer');
    const item = await this.itemsService.findItemOrThrow(transfer.id, dto.itemId);
    this.itemsService.assertNotAllocated(item);
    const quantityChanged = dto.uomId !== undefined || dto.unitQty !== undefined;
    const uomId = dto.uomId === undefined ? item.uomId : dto.uomId;
    const unitQty = dto.unitQty === undefined ? item.unitQty : dto.unitQty;
    await this.itemsService.update(item, {
      ...(quantityChanged && {
        uomId,
        unitQty,
        stockQty: await this.stockQtyOf(transfer, item.inventoryItemId, uomId, unitQty),
      }),
      ...(dto.neededBy !== undefined && { neededBy: dto.neededBy }),
    });
    return { success: true, message: `"${item.itemName}" updated.` };
  }

  // Cancels what is left to issue of a requested transfer's item, with a reason, closing the transfer once nothing is
  // left open on it
  async cancel(dto: CancelStockTransferItemDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    if (transfer.siteId !== headers.siteId) {
      throw new ConflictException({ label: 'Cannot Cancel Item', detail: 'Only the receiving site does this.' });
    }
    if (transfer.status !== StockTransferStatusValues.REQUESTED) {
      throw new ConflictException({
        label: 'Cannot Cancel Item',
        detail: `"${transfer.transferNumber}" isn't requested; change or remove the item instead.`,
      });
    }
    await this.database.runInTransaction(async () => {
      const item = await this.itemsService.findItemOrThrow(transfer.id, dto.itemId);
      await this.itemsService.cancelRemainder(item, dto.reason);
      await this.transfersService.settle(transfer.id, headers.userId);
    });
    return { success: true, message: 'The rest of the item cancelled.' };
  }

  // Returns one page of the transfer's items with how far each has got
  findForTable(transferId: string, state: TableState): Promise<{ result: StockTransferItemRowDto[]; count: number }> {
    return this.itemsService.findForTable(transferId, state);
  }

  // Removes an item from a draft transfer
  async delete(dto: StockTransferItemRefDto, siteId: string): Promise<SuccessResponseDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(this.transfersService.blockersOf(transfer, siteId).edit, 'Cannot Change Transfer');
    const item = await this.itemsService.findItemOrThrow(transfer.id, dto.itemId);
    this.itemsService.assertNotAllocated(item);
    await this.itemsService.delete(item);
    return { success: true, message: `"${item.itemName}" removed.` };
  }

  // Checks the item can move between the transfer's sites in the unit and works out the quantity in its stock unit:
  // the receiving site carries it, the supplying site carries it and offers the unit, the unit converts exactly
  private async stockQtyOf(
    transfer: StockTransferRow,
    inventoryItemId: string,
    uomId: string,
    unitQty: number,
  ): Promise<number> {
    const internal = await this.suppliersService.findInternal(transfer.supplierId);
    if (!internal) throw new NotFoundException('The supplying site of this transfer is no longer one of our sites.');
    await this.itemSitesRepository.isAddedToSite([inventoryItemId], 'inventoryItemId', transfer.siteId);
    await this.suppliersService.assertInternalSupplies(
      internal,
      { siteId: transfer.siteId, legalEntityId: transfer.legalEntityId, inventoryItemId, uomId },
      'inventoryItemId',
    );
    const facts = await this.itemsService.findUnitFactsOrThrow(inventoryItemId, uomId);
    const unitSize = (await this.uomConversionsService.resolveFactors([{ inventoryItemId, uomId }])).get(
      inventoryItemId,
      uomId,
    );
    if (!unitSize) {
      throw new BadRequestException({
        label: 'Unit Not Convertible',
        detail: "This unit has no conversion to the item's stock unit.",
        errors: [{ field: 'uomId', message: 'No conversion to the stock unit' }],
      });
    }
    return this.itemsService.stockQtyOf(unitQty, unitSize, facts);
  }
}
