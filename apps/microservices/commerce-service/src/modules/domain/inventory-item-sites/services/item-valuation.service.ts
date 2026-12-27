import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type CostSourceType,
  type InventoryItemSite,
  type ValuationChangeKind,
  ValuationChangeKindValues,
} from '@/db/schema';
import { ItemValuationDto } from '../dto/entity/item-valuation.dto';
import type { SetValuationDto } from '../dto/request/set-valuation.dto';
import { ItemValuationDomainRepository } from '../repositories/item-valuation.repository';
import { perBatchErrors } from './starting-valuation';
import {
  differenceOutcome,
  issueOutcome,
  receiptOutcome,
  returnOutcome,
  type ValuationOutcome,
  type ValuationState,
  valueAt,
} from './valuation-math';

export interface ValuationSource {
  inventoryItemId: string;
  siteId: string;
  sourceType: CostSourceType;
  sourceId: string;
}

// What a site issues a stock unit of an item at: its valuation price, or each batch's own cost
export type IssuePrice = { per: 'item'; price: bigint } | { per: 'batch' };

// An item's valuation at a site: the price one stock unit is worth there and what the stock on hand is worth in all,
// kept as a moving average of what was received, as a standard price, or batch by batch. Every method runs in the
// caller's transaction
@Injectable()
export class ItemValuationDomainService {
  private readonly logger = new Logger(ItemValuationDomainService.name);

  constructor(private readonly repository: ItemValuationDomainRepository) {}

  // Sets how an item is valued at a site and its valuation price by hand; the stock on hand is revalued at the price.
  // An item valued per batch takes its value from its batches, so its price is set only while it holds no stock, and
  // per-batch valuation is switched only then too
  async setPrice(
    dto: SetValuationDto,
    site: { siteId: string; leCurrencyCode: string; userId: string },
  ): Promise<SuccessResponseDto> {
    if (dto.valuationPrice.currency !== site.leCurrencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `A valuation price is kept in the legal entity's currency, ${site.leCurrencyCode}.`,
        errors: [{ field: 'valuationPrice', message: `Must be in ${site.leCurrencyCode}` }],
      });
    }
    const valuationPrice = majorToMinor(dto.valuationPrice.value, dto.valuationPrice.currency, 'valuationPrice');
    if (valuationPrice <= 0n) {
      throw new BadRequestException({
        label: 'Valuation Price Required',
        detail: 'Enter a valuation price above zero.',
        errors: [{ field: 'valuationPrice', message: 'Must be above zero' }],
      });
    }
    const siteItem = await this.requireSiteItem(dto.inventoryItemId, site.siteId);
    const onHand = await this.repository.findOnHand(dto.inventoryItemId, site.siteId);
    const holdsStock = new Decimal(onHand).gt(0);
    await this.assertControlAllowed(dto, siteItem, holdsStock);
    if (dto.valuedPerBatch && holdsStock && valuationPrice !== siteItem.valuationPrice) {
      throw new BadRequestException({
        label: 'Valued Per Batch',
        detail: 'This item is valued batch by batch, so its price follows what its batches cost while it holds stock.',
        errors: [{ field: 'valuationPrice', message: 'Follows the batches on hand' }],
      });
    }
    const stockValue = dto.valuedPerBatch ? siteItem.stockValue : valueAt(Decimal.max(onHand, 0), valuationPrice);
    await this.repository.setValuationControl(siteItem.id, {
      valuationPrice,
      stockValue,
      priceControl: dto.priceControl,
      valuedPerBatch: dto.valuedPerBatch,
    });
    await this.repository.addChange({
      legalEntityId: siteItem.legalEntityId,
      siteId: siteItem.siteId,
      inventoryItemSiteId: siteItem.id,
      kind: ValuationChangeKindValues.MANUAL,
      onHandBefore: Number(onHand),
      priceBefore: siteItem.valuationPrice,
      priceAfter: valuationPrice,
      valueAfter: stockValue,
      changedBy: site.userId,
    });
    this.logger.log(`Set valuation price of item ${dto.inventoryItemId} at site ${site.siteId}`);
    return { success: true, message: 'Valuation price updated successfully.' };
  }

  // Takes a receipt of an item into its valuation at the site. It is worked out against what the site held before the
  // receipt, so say whether the received stock has landed already
  async applyReceipt(
    source: ValuationSource,
    quantity: Decimal.Value,
    value: bigint,
    stock: { landed: boolean },
  ): Promise<void> {
    const siteItem = await this.requireSiteItem(source.inventoryItemId, source.siteId);
    const held = await this.repository.findOnHand(source.inventoryItemId, source.siteId);
    const onHand = stock.landed ? new Decimal(held).minus(quantity).toString() : held;
    const outcome = receiptOutcome(stateOf(siteItem, onHand), quantity, value);
    await this.keep(siteItem, source, ValuationChangeKindValues.RECEIPT, onHand, outcome, {
      quantity: Number(quantity),
      value,
    });
  }

  // Takes stock that has left the site's stock on hand out of the item's valuation, and answers with what it was
  // worth: the quantity at the valuation price, or `batchValue` — what its batches carried — when the item is valued
  // per batch. Called once the stock has left
  async applyIssue(source: ValuationSource, quantity: Decimal.Value, batchValue: bigint): Promise<bigint> {
    const siteItem = await this.requireSiteItem(source.inventoryItemId, source.siteId);
    const held = await this.repository.findOnHand(source.inventoryItemId, source.siteId);
    const onHand = new Decimal(held).plus(quantity).toString();
    const outcome = issueOutcome(stateOf(siteItem, onHand), quantity, batchValue);
    await this.keep(siteItem, source, ValuationChangeKindValues.ISSUE, onHand, outcome, {
      quantity: Number(quantity),
      value: outcome.movedValue,
    });
    return outcome.movedValue;
  }

  // Puts stock that had left back into the item's valuation at the site, and answers with what it came back worth.
  // Called once the stock is back on hand
  async applyReturn(source: ValuationSource, quantity: Decimal.Value, batchValue: bigint): Promise<bigint> {
    const siteItem = await this.requireSiteItem(source.inventoryItemId, source.siteId);
    const held = await this.repository.findOnHand(source.inventoryItemId, source.siteId);
    const onHand = new Decimal(held).minus(quantity).toString();
    const outcome = returnOutcome(stateOf(siteItem, onHand), quantity, batchValue);
    await this.keep(siteItem, source, ValuationChangeKindValues.RETURN, onHand, outcome, {
      quantity: Number(quantity),
      value: outcome.movedValue,
    });
    return outcome.movedValue;
  }

  // Takes a difference an invoice found against a receipt — its final cost or a charge landed on it — into the item's
  // valuation at the site; `covered` is the part of it the stock still on hand carries
  async applyInvoiceDifference(source: ValuationSource, difference: bigint, covered: bigint): Promise<void> {
    if (difference === 0n) return;
    const siteItem = await this.requireSiteItem(source.inventoryItemId, source.siteId);
    const onHand = await this.repository.findOnHand(source.inventoryItemId, source.siteId);
    const outcome = differenceOutcome(stateOf(siteItem, onHand), difference, covered);
    await this.keep(siteItem, source, ValuationChangeKindValues.INVOICE_DIFFERENCE, onHand, outcome, {
      value: difference,
    });
  }

  // Returns how an item is valued at a site, its valuation price and what its stock on hand is worth
  async find(inventoryItemId: string, siteId: string, leCurrencyCode: string): Promise<ItemValuationDto> {
    const siteItem = await this.repository.findSiteItem(inventoryItemId, siteId);
    if (!siteItem) throw new NotFoundException('The site does not carry this item.');
    return ItemValuationDto.from(siteItem, leCurrencyCode);
  }

  // What a site values a stock unit of each given item at, in its legal entity's currency, by item; an item the site
  // has never valued is absent
  async findPrices(siteId: string, inventoryItemIds: string[]): Promise<Map<string, bigint>> {
    const rows = await this.repository.findValuationPrices(siteId, [...new Set(inventoryItemIds)]);
    return new Map(rows.flatMap((row) => (row.price === null ? [] : [[row.inventoryItemId, row.price] as const])));
  }

  // What a site issues a stock unit of each given item at, by item; an item the site has never valued is absent
  async findIssuePrices(siteId: string, inventoryItemIds: string[]): Promise<Map<string, IssuePrice>> {
    const rows = await this.repository.findValuationPrices(siteId, [...new Set(inventoryItemIds)]);
    return new Map(
      rows.flatMap((row): [string, IssuePrice][] => {
        if (row.valuedPerBatch) return [[row.inventoryItemId, { per: 'batch' }]];
        return row.price === null ? [] : [[row.inventoryItemId, { per: 'item', price: row.price }]];
      }),
    );
  }

  // Writes a movement's outcome: the new price and stock value on the site's item, and the numbers behind it. An item
  // never valued keeps nothing
  private async keep(
    siteItem: InventoryItemSite,
    source: ValuationSource,
    kind: ValuationChangeKind,
    onHand: string,
    outcome: ValuationOutcome,
    moved: { quantity?: number; value: bigint },
  ): Promise<void> {
    if (outcome.priceAfter === null) return;
    if (outcome.priceAfter !== siteItem.valuationPrice || outcome.valueAfter !== siteItem.stockValue) {
      await this.repository.setValuation(siteItem.id, {
        valuationPrice: outcome.priceAfter,
        stockValue: outcome.valueAfter,
      });
    }
    await this.repository.addChange({
      legalEntityId: siteItem.legalEntityId,
      siteId: siteItem.siteId,
      inventoryItemSiteId: siteItem.id,
      kind,
      onHandBefore: Number(onHand),
      quantity: moved.quantity,
      value: moved.value,
      priceBefore: siteItem.valuationPrice,
      priceAfter: outcome.priceAfter,
      valueAfter: outcome.valueAfter,
      priceDifference: outcome.priceDifference,
      uncoveredDifference: outcome.uncoveredDifference,
      sourceType: source.sourceType,
      sourceId: source.sourceId,
    });
  }

  // Refuses valuing per batch an item that has no batches or keeps a standard price, and switching it while the site
  // holds stock, whose value would change meaning
  private async assertControlAllowed(
    dto: SetValuationDto,
    siteItem: InventoryItemSite,
    holdsStock: boolean,
  ): Promise<void> {
    if (dto.valuedPerBatch !== siteItem.valuedPerBatch && holdsStock) {
      throw new BadRequestException({
        label: 'Item Holds Stock',
        detail: 'Valuing per batch is switched only while the site holds no stock of the item.',
        errors: [{ field: 'valuedPerBatch', message: 'The site holds stock of this item' }],
      });
    }
    if (!dto.valuedPerBatch) return;
    const tracking = await this.repository.findItemTracking(dto.inventoryItemId);
    if (!tracking) throw new NotFoundException('Inventory item not found.');
    const errors = perBatchErrors(dto.priceControl, tracking);
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Not Valued Per Batch',
        detail:
          'Only an item tracked by lot or serial number and kept at a moving average can be valued batch by batch.',
        errors,
      });
    }
  }

  private async requireSiteItem(inventoryItemId: string, siteId: string): Promise<InventoryItemSite> {
    const siteItem = await this.repository.findSiteItemForUpdate(inventoryItemId, siteId);
    if (!siteItem) throw new NotFoundException('The site does not carry this item.');
    return siteItem;
  }
}

// An item's valuation at a site before a movement, over the stock it held then
function stateOf(siteItem: InventoryItemSite, onHand: Decimal.Value): ValuationState {
  return {
    priceControl: siteItem.priceControl,
    valuedPerBatch: siteItem.valuedPerBatch,
    price: siteItem.valuationPrice,
    onHand,
    stockValue: siteItem.stockValue,
  };
}
