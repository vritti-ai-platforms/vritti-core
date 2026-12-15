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
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { formatISO } from 'date-fns';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { PurchaseItemQuoteDto, PurchaseItemQuoteRowDto } from '../../items/root/dto/entity/purchase-item-quote.dto';
import { PurchaseDetailQuotationDto } from '../dto/entity/purchase-detail-quotation.dto';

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

  // Requests a quotation from a supplier enrolled in the purchase's purchasing organization: a draft the purchasing
  // organization owns, linked to the purchase, with one line per purchase item still to allocate at a site where the
  // supplier is orderable, in the supplier's unit for it there — its site item's, else its supplier item's, else the
  // item's primary unit — in the currency of the supplier's purchasing-org terms; items a site's rules buy only from
  // suppliers set up for them are left out when this one is not. Only a purchase that requires quotations requests them;
  // the others allocate directly
  async request(
    dto: RequestPurchaseQuotationDto,
    sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ quotationId: string }>> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Request Quotation');
    if (!purchase.quotationsRequired) {
      throw new BadRequestException({
        label: 'Quotations Not Required',
        detail: `"${purchase.purchaseNumber}" does not require quotations, so its items are allocated to suppliers directly.`,
      });
    }
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    const items = (await this.itemsService.findByPurchaseId(purchase.id)).filter((item) =>
      new Decimal(item.primaryQty).gt(item.allocatedPrimaryQty),
    );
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
    const sourcing = await Promise.all(
      orderableSiteIds.map(async (siteId) => {
        const ofSite = items.filter((item) => item.siteId === siteId);
        const [units, unsourced] = await Promise.all([
          this.supplierItemsService.findSiteUnits(
            supplier.id,
            siteId,
            ofSite.map((item) => item.inventoryItemId),
          ),
          this.purchasingRulesService.findUnsourcedItemIds(
            supplier.id,
            siteId,
            ofSite.map((item) => ({
              inventoryItemId: item.inventoryItemId,
              onDate: item.defaultOrderDate ?? item.neededBy,
            })),
          ),
        ]);
        return { siteId, units, unsourced };
      }),
    );
    const siteOf = new Map(sourcing.map((site) => [site.siteId, site]));
    const lines = items.flatMap((item) => {
      const site = siteOf.get(item.siteId);
      if (!site || site.unsourced.has(item.inventoryItemId)) return [];
      return [
        {
          purchaseItemId: item.id,
          inventoryItemId: item.inventoryItemId,
          uomId: site.units.get(item.inventoryItemId) ?? item.primaryUomId,
        },
      ];
    });
    if (lines.length === 0) {
      throw new BadRequestException({
        label: 'Nothing To Quote',
        detail: `The sites of "${purchase.purchaseNumber}" buy its items still to allocate only from suppliers orderable there with the items set up, and this supplier is neither for any of them.`,
        errors: [{ field: 'supplierId', message: 'None of these items set up here' }],
      });
    }

    const { quotationId } = await this.supplierQuotationsService.createDraftForPurchase({
      purchaseId: purchase.id,
      purchaseNumber: purchase.purchaseNumber,
      supplierId: supplier.id,
      currencyCode: supplierTerms.currencyCode,
      validFrom: formatISO(new Date(), { representation: 'date' }),
      lines,
    });

    const leftOutCount = items.length - lines.length;
    this.logger.log(`purchases.quotations.request — ${purchase.purchaseNumber}, supplier: ${supplier.id}`);
    return {
      success: true,
      message:
        leftOutCount > 0
          ? `Quotation requested for ${pluralize('item', lines.length, true)} of "${purchase.purchaseNumber}"; ${pluralize('item', leftOutCount, true)} the supplier is not orderable for or does not have set up at its site left out.`
          : `Quotation requested for ${pluralize('item', lines.length, true)} of "${purchase.purchaseNumber}".`,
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
    const [page, quotations] = await Promise.all([
      this.supplierQuotationsService.findForPurchaseItemTable(purchase.id, purchaseItemId, state),
      this.findForItems(purchase, [purchaseItemId]),
    ]);
    const quotes = PurchaseItemQuoteDto.forItem(quotations, purchaseItemId);
    const quotesByLineId = new Map(quotes.map((quote) => [quote.line.id, quote]));
    const lowestLineIds = this.lowestLineIds(
      quotes,
      item.defaultOrderDate ?? item.neededBy ?? formatISO(new Date(), { representation: 'date' }),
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

  // Returns the quotations a purchase requested that quote the given items, with only those lines, each priced per
  // primary unit
  async findForItems(purchase: PurchaseRow, purchaseItemIds: string[]): Promise<PurchaseDetailQuotationDto[]> {
    const quotations = await this.supplierQuotationsService.findForPurchaseItems(purchase.id, purchaseItemIds);
    const factors = await this.uomConversionsService.resolveFactors(
      quotations.flatMap((quotation) =>
        quotation.items.map((item) => ({ inventoryItemId: item.inventoryItemId, uomId: item.uomId })),
      ),
    );
    return quotations.map((quotation) => PurchaseDetailQuotationDto.from(quotation, factors));
  }

  // Counts the quotations a purchase requested, drafts included
  countForPurchase(purchaseId: string): Promise<number> {
    return this.supplierQuotationsService.countForPurchase(purchaseId);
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
}
