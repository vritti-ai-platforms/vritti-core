import type { PurchaseItemRow } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { RequestPurchaseQuotationDto } from '@domain/purchases/dto/request/request-purchase-quotation.dto';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { PurchaseQuotationTableRowDto } from '@domain/supplier-quotations/dto/entity/purchase-quotation.dto';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { formatISO } from 'date-fns';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchaseItemQuoteDto, PurchaseItemQuoteRowDto } from '../../items/root/dto/entity/purchase-item-quote.dto';
import { PurchaseDetailQuotationDto } from '../dto/entity/purchase-detail-quotation.dto';

// A purchase item as its quotes are read: where it is for and the day the site's sourcing rules count on
type QuotedItem = Pick<PurchaseItemRow, 'id' | 'inventoryItemId' | 'siteId' | 'defaultOrderDate' | 'neededBy'>;

@Injectable()
export class PurchasesQuotationsService {
  private readonly logger = new Logger(PurchasesQuotationsService.name);

  constructor(
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
  ) {}

  // Requests a quotation from a supplier enrolled in the purchase's purchasing organization: the draft it has for the
  // purchase, else a new one the purchasing organization owns, gets one line per item still to allocate, whatever its
  // sites, that the supplier sells, at a site where it is orderable, in the unit it sells it in there and in the currency of its
  // purchasing-org terms. Sourcing rules leave nothing out: they decide what is bought, not who is asked. Items it has a
  // draft or a quotation that has not ended for are left out.
  // Only a purchase that requires quotations requests them; the others allocate directly
  async request(
    dto: RequestPurchaseQuotationDto,
    sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ quotationId: string }>> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Request Quotation');
    this.purchasesRepository.assertApproved(purchase, 'Cannot Request Quotation');
    if (!purchase.quotationsRequired) {
      throw new BadRequestException({
        label: 'Quotations Not Required',
        detail: `"${purchase.purchaseNumber}" does not require quotations, so its items are allocated to suppliers directly.`,
      });
    }
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    const today = formatISO(new Date(), { representation: 'date' });
    const [purchaseItems, quoted] = await Promise.all([
      this.itemsService.findByPurchaseId(purchase.id),
      this.supplierQuotationsService.findQuotedPurchaseItems(purchase.id, today, supplier.id),
    ]);
    const toAllocate = purchaseItems.filter((item) => new Decimal(item.primaryQty).gt(item.allocatedPrimaryQty));
    if (toAllocate.length === 0) {
      throw new BadRequestException({
        label: 'Nothing To Quote',
        detail: `"${purchase.purchaseNumber}" has no items still to allocate.`,
        errors: [{ field: 'supplierId', message: 'Nothing left to quote' }],
      });
    }
    const quotedItemIds = new Set(_.map(quoted, 'purchaseItemId'));
    const items = toAllocate.filter((item) => !quotedItemIds.has(item.id));
    const quotationNumbers = _.uniq(_.map(quoted, 'quotationNumber')).join(', ');
    if (items.length === 0) {
      throw new ConflictException({
        label: 'Already Requested',
        detail: `This supplier already has ${quotationNumbers} for these items of "${purchase.purchaseNumber}"; change that quotation instead.`,
        errors: [{ field: 'supplierId', message: `Already has ${quotationNumbers}` }],
      });
    }
    const siteIds = _.uniq(items.map((item) => item.siteId));
    const terms = await Promise.all(
      siteIds.map((siteId) =>
        this.supplierTermsService.findPurchasingSnapshot(supplier.id, siteId, {
          purchasingOrganizationId: purchase.purchasingOrganizationId,
          legalEntityId: this.purchasesRepository.requireSiteOf(sites, siteId).legalEntityId,
        }),
      ),
    );
    const orderableSiteIds = siteIds.filter((_siteId, index) => {
      const siteTerms = terms[index];
      return siteTerms !== undefined && this.supplierTermsService.purchasableProblemOf(siteTerms) === null;
    });
    const supplierTerms = this.supplierTermsService.requireActiveSnapshot(
      terms[siteIds.indexOf(orderableSiteIds[0])] ?? terms[0],
    );
    const [toQuote, atOtherSites] = _.partition(items, (item) => orderableSiteIds.includes(item.siteId));
    if (toQuote.length === 0) {
      throw new BadRequestException({
        label: 'Nothing To Quote',
        detail: `This supplier can't be ordered from for any site of "${purchase.purchaseNumber}" with items still to allocate.`,
        errors: [{ field: 'supplierId', message: "Can't be ordered from for these sites" }],
      });
    }
    const unitsBySite = new Map(
      await Promise.all(
        orderableSiteIds.map(async (siteId) => {
          const itemIds = toQuote.filter((item) => item.siteId === siteId).map((item) => item.inventoryItemId);
          return [siteId, await this.supplierItemsService.findSiteUnits(supplier.id, siteId, itemIds)] as const;
        }),
      ),
    );
    const lines = _.uniqBy(
      toQuote.flatMap((item) => {
        const uomId = unitsBySite.get(item.siteId)?.get(item.inventoryItemId);
        return uomId ? [{ inventoryItemId: item.inventoryItemId, uomId }] : [];
      }),
      'inventoryItemId',
    );
    const notSold = toQuote.filter((item) => !_.some(lines, { inventoryItemId: item.inventoryItemId }));
    if (lines.length === 0) {
      throw new BadRequestException({
        label: 'Nothing To Quote',
        detail: `This supplier doesn't sell ${_.uniq(_.map(notSold, 'inventoryItemName')).join(', ')}${
          quotedItemIds.size > 0 ? `, and already has ${quotationNumbers} for the rest` : ''
        }. Add the supplier item first, or pick another supplier.`,
        errors: [{ field: 'supplierId', message: "Doesn't sell what is left to quote" }],
      });
    }

    const { quotationId, quotationNumber, isNew } = await this.supplierQuotationsService.requestForPurchase({
      purchaseId: purchase.id,
      purchaseNumber: purchase.purchaseNumber,
      supplierId: supplier.id,
      currencyCode: supplierTerms.currencyCode,
      validFrom: today,
      lines,
    });

    const leftOut = [
      PurchasesQuotationsService.leftOutNote(notSold, "the supplier doesn't sell it"),
      PurchasesQuotationsService.leftOutNote(atOtherSites, "the supplier can't be ordered from for that site"),
      PurchasesQuotationsService.leftOutNote(
        toAllocate.filter((item) => quotedItemIds.has(item.id)),
        `already on ${quotationNumbers}`,
      ),
    ].filter(Boolean);
    this.logger.log(`purchases.quotations.request — ${purchase.purchaseNumber}, supplier: ${supplier.id}`);
    return {
      success: true,
      message: [
        isNew
          ? `Quotation requested for ${pluralize('item', lines.length, true)} of "${purchase.purchaseNumber}".`
          : `${pluralize('item', lines.length, true)} added to quotation "${quotationNumber}".`,
        ...leftOut,
      ].join(' '),
      data: { quotationId },
    };
  }

  // Returns one page of the quotations a purchase requested, drafts included, without their lines; posted is read for
  // the site of the purchase's first item, a quotation posted to the whole purchasing organization counting for all
  async findForTable(
    id: string,
    state: TableState,
  ): Promise<{ result: PurchaseQuotationTableRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    return this.supplierQuotationsService.findForPurchaseTable(purchase.id, state);
  }

  // Returns one page of the quotation lines quoting a purchase item, each priced per primary unit and marked when it is
  // the cheapest in its currency among the quotes posted for the item's site and valid on the item's order day (its
  // default order date, else when it is needed, else today)
  async findItemQuotesTable(
    id: string,
    purchaseItemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemQuoteRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.itemsService.findById(purchase.id, purchaseItemId);
    const page = await this.supplierQuotationsService.findForPurchaseItemTable(purchase.id, purchaseItemId, state);
    const quotes = (await this.findQuotes(purchase, [item])).get(purchaseItemId) ?? [];
    const quotesByLineId = new Map(quotes.map((quote) => [quote.line.id, quote]));
    const lowestLineIds = this.lowestLineIds(
      quotes,
      item.defaultOrderDate ?? formatISO(new Date(), { representation: 'date' }),
    );
    return {
      result: page.result.map((row) =>
        Object.assign(new PurchaseItemQuoteRowDto(), quotesByLineId.get(row.line.id), {
          isLowest: lowestLineIds.has(row.line.id),
        }),
      ),
      count: page.count,
    };
  }

  // Returns the quotes of each given purchase item, cheapest per primary unit first within each currency, each saying
  // whether its site's sourcing rules allow the supplier for the item on the item's order day
  async findQuotes(purchase: PurchaseRow, items: QuotedItem[]): Promise<Map<string, PurchaseItemQuoteDto[]>> {
    const quotations = await this.supplierQuotationsService.findForPurchaseItems(purchase.id, _.map(items, 'id'));
    const factors = await this.uomConversionsService.resolveFactors(
      quotations.flatMap((quotation) =>
        quotation.items.map((item) => ({ inventoryItemId: item.inventoryItemId, uomId: item.uomId })),
      ),
    );
    const priced = quotations.map((quotation) => PurchaseDetailQuotationDto.from(quotation, factors));
    const itemsBySite = Object.entries(_.groupBy(items, 'siteId'));
    const disallowed = new Set(
      (
        await Promise.all(
          _.uniq(_.map(quotations, 'supplierId')).flatMap((supplierId) =>
            itemsBySite.map(async ([siteId, ofSite]) => {
              const unsourced = await this.purchasingRulesService.findUnsourcedItemIds(
                supplierId,
                siteId,
                ofSite.map((item) => ({
                  inventoryItemId: item.inventoryItemId,
                  onDate: item.defaultOrderDate ?? item.neededBy,
                })),
              );
              return ofSite
                .filter((item) => unsourced.has(item.inventoryItemId))
                .map((item) => `${supplierId}|${item.id}`);
            }),
          ),
        )
      ).flat(),
    );
    return new Map(
      items.map((item) => [
        item.id,
        PurchaseItemQuoteDto.forItem(priced, item.id, (supplierId) => !disallowed.has(`${supplierId}|${item.id}`)),
      ]),
    );
  }

  // The cheapest line per currency, per primary unit, among the posted quotes valid on the day; the quotes come cheapest
  // first within each currency
  private lowestLineIds(quotes: PurchaseItemQuoteDto[], onDate: string): Set<string> {
    const lowest = new Map<string, string>();
    for (const quote of quotes) {
      const isValid = quote.validFrom <= onDate && (quote.validTo === null || quote.validTo >= onDate);
      const currency = quote.line.unitPricePerPrimary.currency;
      if (quote.isPosted && isValid && !lowest.has(currency)) lowest.set(currency, quote.line.id);
    }
    return new Set(lowest.values());
  }

  // Names the items left out of a quotation and why; empty when none is
  private static leftOutNote(items: { inventoryItemName: string }[], reason: string): string {
    return items.length === 0 ? '' : `Left out ${_.map(items, 'inventoryItemName').join(', ')}: ${reason}.`;
  }
}
