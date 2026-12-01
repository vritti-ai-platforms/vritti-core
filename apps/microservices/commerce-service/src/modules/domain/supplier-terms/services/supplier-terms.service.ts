import { Injectable } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { PURCHASE_TYPE_FLOWS, purchaseTypeEnum, purchaseTypeLabel } from '@/db/schema';
import { SupplierEffectiveTermsDto } from '../dto/entity/supplier-effective-terms.dto';
import {
  type SiteSupplierSelectFilters,
  SiteSupplierSelectRepository,
} from '../repositories/site-supplier-select.repository';
import {
  SupplierTermsDomainRepository,
  type SupplierTermsPicks,
  type SupplierTermsScope,
} from '../repositories/supplier-terms.repository';

// A supplier's terms in force at a site: its purchasing org record, its legal entity record, and the site's settings
@Injectable()
export class SupplierTermsDomainService {
  constructor(
    private readonly repository: SupplierTermsDomainRepository,
    private readonly siteSupplierSelectRepository: SiteSupplierSelectRepository,
  ) {}

  // Rejects a payment term or order contact pick that is unusable or not the supplier's own
  async assertSupplierPicksUsable(supplierId: string, picks: SupplierTermsPicks): Promise<void> {
    const supplier = await this.repository.findSupplier(supplierId);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    await this.repository.assertPicksUsable(supplier.partyId, picks);
  }

  // Returns options of the suppliers extended to the site's purchasing org with their terms there; with
  // supplyingInventoryItemIds, each marked when it supplies the item and, with onlySupplying, only those
  findSuppliersForSelect(query: SelectOptionsQueryDto, filters: SiteSupplierSelectFilters): Promise<SelectQueryResult> {
    return this.siteSupplierSelectRepository.findForSiteSelectOptions(selectPageOptions(query), filters);
  }

  // Returns supplier options for a picker for an item, with the units each supplier sells it in
  findPricedSuppliersForSelect(
    query: SelectOptionsQueryDto,
    filters: SiteSupplierSelectFilters & { pricedItemId: string },
  ): Promise<SelectQueryResult> {
    return this.siteSupplierSelectRepository.findForPricedSiteSelectOptions(selectPageOptions(query), filters);
  }

  // Returns the purchase types a supplier may be set to, each with its flow's steps and whether it is available; a type
  // not built yet is offered only when asked for by value, so terms already set to it still read
  findPurchaseTypesForSelect(query: SelectOptionsQueryDto): SelectQueryResult {
    const values = query.values?.split(',').filter(Boolean);
    const search = query.search?.trim().toLowerCase();
    const options = purchaseTypeEnum.enumValues
      .filter((type) => (values ? values.includes(type) : PURCHASE_TYPE_FLOWS[type].available))
      .map((type) => ({
        value: type,
        label: purchaseTypeLabel(type),
        description: PURCHASE_TYPE_FLOWS[type].description,
        additionals: { steps: [...PURCHASE_TYPE_FLOWS[type].steps], available: PURCHASE_TYPE_FLOWS[type].available },
      }))
      .filter((option) => !search || option.label.toLowerCase().includes(search));
    return { options, hasMore: false, totalCount: options.length };
  }

  // Returns the supplier's terms in force at a site, or undefined when the supplier is not extended to the site's
  // purchasing org. In a purchasing-org workspace name the site's LE
  findPurchasingSnapshot(
    supplierId: string,
    siteId: string,
    scope: SupplierTermsScope = {},
  ): Promise<SupplierEffectiveTermsDto | undefined> {
    return this.findEffectiveTerms(supplierId, siteId, scope);
  }

  // Returns the supplier's terms in force at a site (the request's when none is named), or undefined when the supplier
  // is not extended to the site's purchasing org
  async findEffectiveTerms(
    supplierId: string,
    siteId?: string,
    scope: SupplierTermsScope = {},
  ): Promise<SupplierEffectiveTermsDto | undefined> {
    const purchasingOrg = await this.repository.findPurchasingOrgTerms(
      supplierId,
      scope.purchasingOrganizationId ?? null,
    );
    if (!purchasingOrg) return undefined;
    const context = await this.repository.findTermsContext(supplierId, siteId, scope.legalEntityId ?? null);
    if (!context) throw new NotFoundException('Supplier not found.');
    return SupplierEffectiveTermsDto.from(context, purchasingOrg);
  }

  // Returns the approvers of each given purchasing org record, keyed by its id
  async findApproverUserIds(ids: string[]): Promise<Map<string, string[]>> {
    if (ids.length === 0) return new Map();
    const rows = await this.repository.findPurchasingOrgApprovers([...new Set(ids)]);
    return new Map(rows.map((row) => [row.id, row.approverUserIds]));
  }

  // Loads the supplier's terms in force at a site, throwing when it is not extended to the site's purchasing org
  async findBySupplierAndSiteOrThrow(
    supplierId: string,
    siteId?: string,
    scope: SupplierTermsScope = {},
  ): Promise<SupplierEffectiveTermsDto> {
    const terms = await this.findEffectiveTerms(supplierId, siteId, scope);
    if (!terms) throw new NotFoundException("Supplier is not extended to this site's purchasing organization.");
    return terms;
  }

  // Returns why a supplier cannot be bought from at a site — not extended, inactive, blocked or without a record at
  // the site's legal entity — or null when it can
  purchasableProblemOf(terms: SupplierEffectiveTermsDto | undefined): string | null {
    if (!terms) return 'Not extended to the purchasing organization';
    if (!terms.isActive || !terms.isSupplierActive) return 'Supplier inactive';
    if (terms.purchasingBlocked) return 'Supplier blocked from purchasing';
    if (terms.legalEntityId && !terms.hasLegalEntityRecord) return "Not extended to the site's legal entity";
    return null;
  }

  // Returns the supplier's terms at a site, rejecting a supplier not orderable there: not extended to the purchasing
  // org, inactive, blocked, or without a record at the site's legal entity
  requireActiveSnapshot(terms: SupplierEffectiveTermsDto | undefined): SupplierEffectiveTermsDto {
    if (!terms?.isActive || !terms.isSupplierActive) {
      throw new BadRequestException({
        label: 'Supplier Not Orderable',
        detail: terms
          ? 'The supplier is inactive in this purchasing organization. Activate it before buying from it.'
          : "The supplier is not extended to this site's purchasing organization. Extend it before buying from it here.",
        errors: [{ field: 'supplierId', message: terms ? 'Inactive' : 'Not extended' }],
      });
    }
    if (terms.purchasingBlocked) {
      throw new BadRequestException({
        label: 'Supplier Blocked',
        detail: 'Purchasing from this supplier is blocked. Unblock the supplier before buying from it.',
        errors: [{ field: 'supplierId', message: 'Blocked from purchasing' }],
      });
    }
    if (terms.legalEntityId && !terms.hasLegalEntityRecord) {
      throw new BadRequestException({
        label: 'Supplier Not In Legal Entity',
        detail:
          "The supplier is not extended to this site's legal entity, so its invoices could not be posted there. Extend it first.",
        errors: [{ field: 'supplierId', message: 'Not extended to the legal entity' }],
      });
    }
    return terms;
  }

  // Rejects buying from a supplier not orderable at the site (the request's when none is named)
  async assertPurchasable(supplierId: string, siteId?: string, scope: SupplierTermsScope = {}): Promise<void> {
    this.requireActiveSnapshot(await this.findEffectiveTerms(supplierId, siteId, scope));
  }
}
