import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type CostSourceType, type InventoryItemSite, ValuationChangeKindValues } from '@/db/schema';
import { ItemValuationDto } from '../dto/entity/item-valuation.dto';
import type { SetValuationDto } from '../dto/request/set-valuation.dto';
import { ItemValuationDomainRepository } from '../repositories/item-valuation.repository';
import { invoiceDifferenceOutcome, receiptOutcome, type ValuationOutcome } from './valuation-math';

interface ValuationSource {
  inventoryItemId: string;
  siteId: string;
  sourceType: CostSourceType;
  sourceId: string;
}

// An item's valuation price at a site: the price one stock unit is worth there, kept as a moving average of what was
// received or as a standard price. Every method runs in the caller's transaction
@Injectable()
export class ItemValuationDomainService {
  private readonly logger = new Logger(ItemValuationDomainService.name);

  constructor(private readonly repository: ItemValuationDomainRepository) {}

  // Sets an item's price control and valuation price at a site by hand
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
    await this.repository.setValuation(siteItem.id, valuationPrice, dto.priceControl);
    await this.repository.addChange({
      legalEntityId: siteItem.legalEntityId,
      siteId: siteItem.siteId,
      inventoryItemSiteId: siteItem.id,
      kind: ValuationChangeKindValues.MANUAL,
      onHandBefore: Number(onHand),
      priceBefore: siteItem.valuationPrice,
      priceAfter: valuationPrice,
      changedBy: site.userId,
    });
    this.logger.log(`Set valuation price of item ${dto.inventoryItemId} at site ${site.siteId}`);
    return { success: true, message: 'Valuation price updated successfully.' };
  }

  // Takes a receipt of an item into its valuation price at the site. The price is worked out against what the site
  // held before the receipt, so say whether the received stock has landed already
  async applyReceipt(
    source: ValuationSource,
    quantity: Decimal.Value,
    value: bigint,
    stock: { landed: boolean },
  ): Promise<void> {
    const siteItem = await this.requireSiteItem(source.inventoryItemId, source.siteId);
    const held = await this.repository.findOnHand(source.inventoryItemId, source.siteId);
    const onHand = stock.landed ? new Decimal(held).minus(quantity).toString() : held;
    const outcome = receiptOutcome(
      { priceControl: siteItem.priceControl, price: siteItem.valuationPrice, onHand },
      quantity,
      value,
    );
    await this.keep(siteItem, source, ValuationChangeKindValues.RECEIPT, onHand, outcome, {
      quantity: Number(quantity),
      value,
    });
  }

  // Takes a difference an invoice found against a receipt into the item's valuation price at the site; `covered` is
  // the part of it the stock still on hand carries
  async applyInvoiceDifference(source: ValuationSource, difference: bigint, covered: bigint): Promise<void> {
    if (difference === 0n) return;
    const siteItem = await this.requireSiteItem(source.inventoryItemId, source.siteId);
    const onHand = await this.repository.findOnHand(source.inventoryItemId, source.siteId);
    const outcome = invoiceDifferenceOutcome(
      { priceControl: siteItem.priceControl, price: siteItem.valuationPrice, onHand },
      difference,
      covered,
    );
    await this.keep(siteItem, source, ValuationChangeKindValues.INVOICE_DIFFERENCE, onHand, outcome, {
      value: difference,
    });
  }

  // Returns an item's price control and valuation price at a site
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

  // Writes a movement's outcome: the new price on the site's item, and the numbers behind it
  private async keep(
    siteItem: InventoryItemSite,
    source: ValuationSource,
    kind: typeof ValuationChangeKindValues.RECEIPT | typeof ValuationChangeKindValues.INVOICE_DIFFERENCE,
    onHand: string,
    outcome: ValuationOutcome,
    moved: { quantity?: number; value: bigint },
  ): Promise<void> {
    if (outcome.priceAfter === null) return;
    if (outcome.priceAfter !== siteItem.valuationPrice) {
      await this.repository.setValuation(siteItem.id, outcome.priceAfter);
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
      priceDifference: outcome.priceDifference,
      uncoveredDifference: outcome.uncoveredDifference,
      sourceType: source.sourceType,
      sourceId: source.sourceId,
    });
  }

  private async requireSiteItem(inventoryItemId: string, siteId: string): Promise<InventoryItemSite> {
    const siteItem = await this.repository.findSiteItemForUpdate(inventoryItemId, siteId);
    if (!siteItem) throw new NotFoundException('The site does not carry this item.');
    return siteItem;
  }
}
