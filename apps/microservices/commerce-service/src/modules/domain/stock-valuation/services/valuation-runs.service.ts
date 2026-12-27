import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { inventoryItems, type ValuationRunMethod, valuationRunItems, valuationRuns } from '@/db/schema';
import { ValuationRunDto } from '../dto/entity/valuation-run.dto';
import { ValuationRunItemDto } from '../dto/entity/valuation-run-item.dto';
import { ValuationRunItemsDomainRepository } from '../repositories/valuation-run-items.repository';
import { ValuationRunsDomainRepository } from '../repositories/valuation-runs.repository';
import { runValueOf } from './run-math';

// The period-end runs that value a site's stock on hand another way than its books do — first in, first out, or at
// the lower of its book value and the price it was last received at — and keep the result beside the book value. A
// run reports; it changes no price and posts nothing
@Injectable()
export class ValuationRunsDomainService {
  private readonly logger = new Logger(ValuationRunsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    siteId: { column: valuationRuns.siteId, type: 'string' },
    method: { column: valuationRuns.method, type: 'string' },
    createdAt: { column: valuationRuns.createdAt, type: 'string' },
  };

  private static readonly ITEM_FIELD_MAP: FieldMap = {
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    inventoryItemSku: { column: inventoryItems.sku, type: 'string' },
    onHand: { column: valuationRunItems.onHand, type: 'number' },
  };

  constructor(
    private readonly repository: ValuationRunsDomainRepository,
    private readonly itemsRepository: ValuationRunItemsDomainRepository,
  ) {}

  // Values everything the site holds now by the method and keeps the result, in the caller's transaction at the site
  async create(
    run: { siteId: string; legalEntityId: string; method: ValuationRunMethod; currencyCode: string },
    userId: string,
  ): Promise<CreateResponseDto<{ id: string }>> {
    const held = await this.repository.findHeldStock(run.siteId);
    if (held.length === 0) {
      throw new BadRequestException({
        label: 'Nothing to Value',
        detail: 'The site holds no stock.',
        errors: [{ field: 'siteId', message: 'Holds no stock' }],
      });
    }
    const receipts = _.groupBy(await this.repository.findCoveringReceipts(run.siteId), 'inventoryItemSiteId');
    const items = held.map((stock) => {
      const value = runValueOf(run.method, {
        onHand: stock.onHand,
        bookValue: stock.stockValue,
        valuationPrice: stock.valuationPrice,
        receipts: receipts[stock.inventoryItemSiteId] ?? [],
      });
      return {
        inventoryItemSiteId: stock.inventoryItemSiteId,
        onHand: Number(stock.onHand),
        bookValue: stock.stockValue,
        runValue: value.runValue,
        uncoveredQuantity: value.uncoveredQuantity.toNumber(),
      };
    });
    const created = await this.repository.createRun(
      {
        ...run,
        itemCount: items.length,
        bookValue: items.reduce((sum, item) => sum + item.bookValue, 0n),
        runValue: items.reduce((sum, item) => sum + item.runValue, 0n),
        runBy: userId,
      },
      items,
    );
    this.logger.log(`Valued ${items.length} items at site ${run.siteId} (${run.method})`);
    return { success: true, message: 'Stock valued.', data: { id: created.id } };
  }

  // Returns one run
  async findById(id: string): Promise<ValuationRunDto> {
    const run = await this.repository.findById(id);
    if (!run) throw new NotFoundException('Valuation run not found.');
    return ValuationRunDto.from(run);
  }

  // Returns one page of runs, latest first
  async table(state: TableState): Promise<{ result: ValuationRunDto[]; count: number }> {
    const where = FilterProcessor.buildWhere(state.filters, ValuationRunsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, ValuationRunsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [desc(valuationRuns.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(ValuationRunDto.from), count };
  }

  // Returns one page of what a run valued, the items furthest from their book value first
  async itemsTable(runId: string, state: TableState): Promise<{ result: ValuationRunItemDto[]; count: number }> {
    const run = await this.repository.findById(runId);
    if (!run) throw new NotFoundException('Valuation run not found.');
    const where = and(
      eq(valuationRunItems.valuationRunId, runId),
      FilterProcessor.buildWhere(state.filters, ValuationRunsDomainService.ITEM_FIELD_MAP),
      FilterProcessor.buildSearch(state.search, ValuationRunsDomainService.ITEM_FIELD_MAP),
    );
    const orderBy = FilterProcessor.buildOrderBy(state.sort, ValuationRunsDomainService.ITEM_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.itemsRepository.findForTable({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [desc(valuationRunItems.bookValue)],
      limit,
      offset,
    });
    return { result: result.map((row) => ValuationRunItemDto.from(row, run.currencyCode)), count };
  }
}
