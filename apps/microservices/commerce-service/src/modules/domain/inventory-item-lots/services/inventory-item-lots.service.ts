import { Injectable } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, ilike } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type InventoryItemLot, type InventoryItemLotUomSize, inventoryItemLots } from '@/db/schema';
import { InventoryItemLotDto } from '../dto/entity/inventory-item-lot.dto';
import { InventoryItemLotsDomainRepository } from '../repositories/inventory-item-lots.repository';

type BatchMeasure = Pick<InventoryItemLotUomSize, 'uomId' | 'uomQty' | 'primaryUomQty'>;

@Injectable()
export class InventoryItemLotsDomainService {
  private static readonly LOTS_FIELD_MAP: FieldMap = {
    lotNumber: { column: inventoryItemLots.lotNumber, type: 'string' },
    expiryDate: { column: inventoryItemLots.expiryDate, type: 'string' },
    manufacturingDate: { column: inventoryItemLots.manufacturingDate, type: 'string' },
  };

  constructor(private readonly repository: InventoryItemLotsDomainRepository) {}

  // Creates a new inventory lot with what it was measured at, when it was, in the caller's transaction
  async createLot(data: {
    inventoryItemId: string;
    lotNumber: string;
    manufacturingDate?: string | null;
    expiryDate: string;
    mrp?: bigint | null;
    mrpCurrencyCode?: string | null;
    size?: BatchMeasure | null;
  }): Promise<InventoryItemLot> {
    const lot = await this.repository.createLot({
      inventoryItemId: data.inventoryItemId,
      lotNumber: data.lotNumber,
      manufacturingDate: data.manufacturingDate,
      expiryDate: data.expiryDate,
      mrp: data.mrp,
      mrpCurrencyCode: data.mrpCurrencyCode,
    });
    if (data.size) await this.repository.createSize({ lotId: lot.id, ...data.size });
    return lot;
  }

  async findLotsForTable(
    inventoryItemId: string,
    state: TableState,
    _leCurrencyCode?: string,
  ): Promise<{ result: InventoryItemLotDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, InventoryItemLotsDomainService.LOTS_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, InventoryItemLotsDomainService.LOTS_FIELD_MAP);
    const where = and(filterWhere, searchWhere) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, InventoryItemLotsDomainService.LOTS_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findLotsForTable(inventoryItemId, {
      where,
      orderBy: orderBy.length > 0 ? orderBy : undefined,
      limit,
      offset,
    });

    return { result: result.map((row) => InventoryItemLotDto.from(row)), count };
  }

  // Returns existing lot or creates a new one. Lot identity is (orgId, inventoryItemId, lotNumber).
  async findOrCreateLot(params: {
    inventoryItemId: string;
    lotNumber: string;
    manufacturingDate?: string | null;
    expiryDate: string;
    mrp?: bigint | null;
    mrpCurrencyCode?: string | null;
  }): Promise<InventoryItemLot> {
    const existing = await this.repository.findByItemAndNumber(params.inventoryItemId, params.lotNumber);
    if (existing) {
      if (params.mrp != null) {
        await this.repository.updateMrp(existing.id, params.mrp, params.mrpCurrencyCode ?? null);
      }
      return existing;
    }

    return this.repository.createLot({
      inventoryItemId: params.inventoryItemId,
      lotNumber: params.lotNumber,
      manufacturingDate: params.manufacturingDate ?? null,
      expiryDate: params.expiryDate,
      mrp: params.mrp ?? null,
      mrpCurrencyCode: params.mrpCurrencyCode ?? null,
    });
  }

  // Returns what a batch was measured at, if it was
  findSize(lotId: string): Promise<InventoryItemLotUomSize | undefined> {
    return this.repository.findSize(lotId);
  }

  // Returns the inventory lot for an item if one already exists with this lot number.
  findByItemAndNumber(inventoryItemId: string, lotNumber: string): Promise<InventoryItemLot | undefined> {
    return this.repository.findByItemAndNumber(inventoryItemId, lotNumber);
  }

  // Returns paginated lot options, optionally filtered to a specific inventory item
  async findForSelect(query: SelectOptionsQueryDto & { inventoryItemId?: string }): Promise<SelectQueryResult> {
    const search = query.search?.trim();
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      search: undefined,
      value: { default: 'id', allowed: { id: inventoryItemLots.id } },
      label: { default: 'lotNumber', allowed: { lotNumber: inventoryItemLots.lotNumber } },
      orderBy: {
        default: 'expiry',
        allowed: {
          expiry: inventoryItemLots.expiryDate,
          lotNumber: inventoryItemLots.lotNumber,
          newest: { by: inventoryItemLots.createdAt, direction: 'desc' },
        },
      },
      where: query.inventoryItemId ? { inventoryItemId: query.inventoryItemId } : undefined,
      conditions: search ? [ilike(inventoryItemLots.lotNumber, `%${search}%`)] : undefined,
    });
  }
}
