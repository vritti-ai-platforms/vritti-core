import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type NewSupplierPoEnrollment,
  type PartyCommunicationChannel,
  PartyCommunicationChannelValues,
  PURCHASE_TYPE_FLOWS,
  type PurchaseType,
  purchaseTypeEnum,
  purchaseTypeLabel,
  transfersStock,
} from '@/db/schema';
import { SupplierEffectiveTermsDto } from '../dto/entity/supplier-effective-terms.dto';
import {
  type SiteSupplierSelectFilters,
  SiteSupplierSelectRepository,
} from '../repositories/site-supplier-select.repository';
import {
  type SupplierOrderCommunicationRecord,
  type SupplierOrderingPool,
  SupplierTermsDomainRepository,
  type SupplierTermsScope,
} from '../repositories/supplier-terms.repository';

export interface SupplierOrderingPicks {
  orderPersonId?: string | null;
  orderEmailCommunicationId?: string | null;
  orderPhoneCommunicationId?: string | null;
  orderAddressId?: string | null;
}

export type SupplierOrderingTerms = SupplierEffectiveTermsDto & { paymentTermId: string };

export type SupplierOrderCommunication = { communicationId: string; partyId: string; value: string };

export interface SupplierOrdering {
  supplierPartyId: string;
  person?: { relationshipId: string; personPartyId: string; name: string } | null;
  email?: SupplierOrderCommunication | null;
  phone?: SupplierOrderCommunication | null;
  address?: { addressId: string; address: Address } | null;
}

export type SupplierEnrollmentPickColumns = Required<
  Pick<
    NewSupplierPoEnrollment,
    | 'supplierPartyId'
    | 'orderAddressId'
    | 'orderRelationshipId'
    | 'orderPersonPartyId'
    | 'orderEmailCommunicationId'
    | 'orderEmailPartyId'
    | 'orderPhoneCommunicationId'
    | 'orderPhonePartyId'
  >
>;

const ORDER_COMMUNICATION_PICKS = {
  [PartyCommunicationChannelValues.EMAIL]: {
    field: 'orderEmailCommunicationId',
    label: 'Invalid Order Email',
    noun: 'email address',
  },
  [PartyCommunicationChannelValues.PHONE]: {
    field: 'orderPhoneCommunicationId',
    label: 'Invalid Order Phone',
    noun: 'phone number',
  },
} as const;

// A supplier's terms in force at a site: its purchasing org record, its legal entity record, and the site's settings
@Injectable()
export class SupplierTermsDomainService {
  constructor(
    private readonly repository: SupplierTermsDomainRepository,
    private readonly siteSupplierSelectRepository: SiteSupplierSelectRepository,
  ) {}

  // Returns options of the suppliers enrolled in the site's purchasing org with their terms there; with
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

  // Returns the purchase types a supplier may be set to, each with its flow's steps and whether it is available: only a
  // stock transfer for an internal supplier (one of our sites), every other type for an outside one; a type not built
  // yet is offered only when asked for by value, so terms already set to it still read
  findPurchaseTypesForSelect(query: SelectOptionsQueryDto, internalSupplier: boolean): SelectQueryResult {
    const values = query.values?.split(',').filter(Boolean);
    const search = query.search?.trim().toLowerCase();
    const offered = (type: PurchaseType) =>
      PURCHASE_TYPE_FLOWS[type].available && transfersStock(type) === internalSupplier;
    const options = purchaseTypeEnum.enumValues
      .filter((type) => (values ? values.includes(type) : offered(type)))
      .map((type) => ({
        value: type,
        label: purchaseTypeLabel(type),
        description: PURCHASE_TYPE_FLOWS[type].description,
        additionals: { steps: [...PURCHASE_TYPE_FLOWS[type].steps], available: PURCHASE_TYPE_FLOWS[type].available },
      }))
      .filter((option) => !search || option.label.toLowerCase().includes(search));
    return { options, hasMore: false, totalCount: options.length };
  }

  // Returns the supplier's terms in force at a site, or undefined when the supplier is not enrolled in the site's
  // purchasing org. In a purchasing-org workspace name the site's LE
  findPurchasingSnapshot(
    supplierId: string,
    siteId: string,
    scope: SupplierTermsScope,
  ): Promise<SupplierEffectiveTermsDto | undefined> {
    return this.findEffectiveTerms(supplierId, siteId, scope);
  }

  // Returns the supplier's terms in force at a site (the request's when none is named), or undefined when the supplier
  // is not enrolled in the site's purchasing org
  async findEffectiveTerms(
    supplierId: string,
    siteId: string | undefined,
    scope: SupplierTermsScope,
  ): Promise<SupplierEffectiveTermsDto | undefined> {
    const purchasingOrg = await this.repository.findPurchasingOrgTerms(supplierId, scope.purchasingOrganizationId);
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

  // Loads the supplier's terms in force at a site, throwing when it is not enrolled in the site's purchasing org
  async findBySupplierAndSiteOrThrow(
    supplierId: string,
    siteId: string | undefined,
    scope: SupplierTermsScope,
  ): Promise<SupplierEffectiveTermsDto> {
    const terms = await this.findEffectiveTerms(supplierId, siteId, scope);
    if (!terms) throw new NotFoundException("Supplier is not enrolled in this site's purchasing organization.");
    return terms;
  }

  // Checks a purchasing org record's payment term (none for a stock transfer) and ordering picks against the supplier's
  // pool and returns the picks as the record's columns, each owner filled in; a pick left out is cleared
  async resolveEnrollmentPicks(
    supplierId: string,
    fields: SupplierOrderingPicks & { paymentTermId?: string | null },
  ): Promise<SupplierEnrollmentPickColumns> {
    const ordering = await this.resolveOrderingPicks(
      supplierId,
      {
        orderPersonId: fields.orderPersonId ?? null,
        orderEmailCommunicationId: fields.orderEmailCommunicationId ?? null,
        orderPhoneCommunicationId: fields.orderPhoneCommunicationId ?? null,
        orderAddressId: fields.orderAddressId ?? null,
      },
      fields.paymentTermId,
    );
    return {
      supplierPartyId: ordering.supplierPartyId,
      orderAddressId: ordering.address?.addressId ?? null,
      orderRelationshipId: ordering.person?.relationshipId ?? null,
      orderPersonPartyId: ordering.person?.personPartyId ?? null,
      orderEmailCommunicationId: ordering.email?.communicationId ?? null,
      orderEmailPartyId: ordering.email?.partyId ?? null,
      orderPhoneCommunicationId: ordering.phone?.communicationId ?? null,
      orderPhonePartyId: ordering.phone?.partyId ?? null,
    };
  }

  // Checks the order contact, email, phone and address picked for a supplier against its pool and returns each with its
  // owner and text; a pick left out stays out (undefined), null clears it. The contact is an active contact (person) of
  // the supplier company; an email or phone is an active one on its channel of the company or of the picked person —
  // with no person given, of any active contact of the company; the address is an active one of the company
  async resolveOrderingPicks(
    supplierId: string,
    picks: SupplierOrderingPicks,
    paymentTermId?: string | null,
  ): Promise<SupplierOrdering> {
    const pool = await this.repository.findOrderingPool(supplierId, {
      personPartyId: picks.orderPersonId,
      emailCommunicationId: picks.orderEmailCommunicationId,
      phoneCommunicationId: picks.orderPhoneCommunicationId,
      addressId: picks.orderAddressId,
      paymentTermId,
    });
    if (!pool) throw new NotFoundException('Supplier not found.');
    if (paymentTermId) SupplierTermsDomainService.assertPaymentTermUsable(pool.paymentTerm);
    const ordering: SupplierOrdering = { supplierPartyId: pool.supplierPartyId };
    if (picks.orderPersonId !== undefined) {
      ordering.person = picks.orderPersonId
        ? SupplierTermsDomainService.orderPerson(pool.contact, picks.orderPersonId)
        : null;
    }
    if (picks.orderEmailCommunicationId !== undefined) {
      ordering.email = picks.orderEmailCommunicationId
        ? SupplierTermsDomainService.orderCommunication(
            pool,
            pool.email,
            picks.orderPersonId,
            picks.orderEmailCommunicationId,
            PartyCommunicationChannelValues.EMAIL,
          )
        : null;
    }
    if (picks.orderPhoneCommunicationId !== undefined) {
      ordering.phone = picks.orderPhoneCommunicationId
        ? SupplierTermsDomainService.orderCommunication(
            pool,
            pool.phone,
            picks.orderPersonId,
            picks.orderPhoneCommunicationId,
            PartyCommunicationChannelValues.PHONE,
          )
        : null;
    }
    if (picks.orderAddressId !== undefined) {
      ordering.address = picks.orderAddressId
        ? SupplierTermsDomainService.orderAddress(pool, picks.orderAddressId)
        : null;
    }
    return ordering;
  }

  // Returns why a supplier cannot be bought from at a site — not enrolled, inactive, blocked or, unless it supplies by
  // stock transfer, without a record at the site's legal entity — or null when it can
  purchasableProblemOf(terms: SupplierEffectiveTermsDto | undefined): string | null {
    if (!terms) return 'Not enrolled in the purchasing organization';
    if (!terms.isActive || !terms.isSupplierActive) return 'Supplier inactive';
    if (terms.purchasingBlocked) return 'Supplier blocked from purchasing';
    if (SupplierTermsDomainService.needsLegalEntityRecord(terms)) return "Not enrolled in the site's legal entity";
    return null;
  }

  // Returns the supplier's terms at a site, rejecting a supplier not orderable there: not enrolled in the purchasing
  // org, inactive, blocked, or — unless it supplies by stock transfer — without a record at the site's legal entity
  requireActiveSnapshot(terms: SupplierEffectiveTermsDto | undefined): SupplierEffectiveTermsDto {
    if (!terms?.isActive || !terms.isSupplierActive) {
      throw new BadRequestException({
        label: 'Supplier Not Orderable',
        detail: terms
          ? 'The supplier is inactive in this purchasing organization. Activate it before buying from it.'
          : "The supplier is not enrolled in this site's purchasing organization. Enroll it before buying from it here.",
        errors: [{ field: 'supplierId', message: terms ? 'Inactive' : 'Not enrolled' }],
      });
    }
    if (terms.purchasingBlocked) {
      throw new BadRequestException({
        label: 'Supplier Blocked',
        detail: 'Purchasing from this supplier is blocked. Unblock the supplier before buying from it.',
        errors: [{ field: 'supplierId', message: 'Blocked from purchasing' }],
      });
    }
    if (SupplierTermsDomainService.needsLegalEntityRecord(terms)) {
      throw new BadRequestException({
        label: 'Supplier Not In Legal Entity',
        detail:
          "The supplier is not enrolled in this site's legal entity, so its invoices could not be posted there. Enroll it first.",
        errors: [{ field: 'supplierId', message: 'Not enrolled here' }],
      });
    }
    return terms;
  }

  // Returns the supplier's terms for ordering on a purchase order, refusing an internal supplier, which supplies by stock
  // transfer and has no payment term
  requireOrderingTerms(terms: SupplierEffectiveTermsDto): SupplierOrderingTerms {
    if (terms.paymentTermId !== null && !transfersStock(terms.purchaseType)) {
      return { ...terms, paymentTermId: terms.paymentTermId };
    }
    throw new BadRequestException({
      label: 'Supplied By Stock Transfer',
      detail:
        'This supplier is one of our sites; it supplies on a stock transfer, never on a purchase order or invoice.',
      errors: [{ field: 'supplierId', message: 'Supplies by stock transfer' }],
    });
  }

  // Rejects buying from a supplier not orderable at the site (the request's when none is named)
  async assertPurchasable(supplierId: string, siteId: string | undefined, scope: SupplierTermsScope): Promise<void> {
    this.requireActiveSnapshot(await this.findEffectiveTerms(supplierId, siteId, scope));
  }

  // Whether the terms lack the record at the site's legal entity a supplier's invoices post through; one of our sites
  // supplying by stock transfer needs none
  private static needsLegalEntityRecord(terms: SupplierEffectiveTermsDto): boolean {
    return terms.legalEntityId !== null && !terms.hasLegalEntityRecord && !transfersStock(terms.purchaseType);
  }

  // Refuses a payment term that does not exist or is still a draft
  private static assertPaymentTermUsable(term: SupplierOrderingPool['paymentTerm']): void {
    if (term?.isPublished) return;
    throw new BadRequestException({
      label: 'Invalid Payment Term',
      detail: term
        ? 'The selected payment term is a draft. Pick a published payment term.'
        : 'The selected payment term does not exist.',
      errors: [{ field: 'paymentTermId', message: term ? 'Payment term is not published' : 'Payment term not found' }],
    });
  }

  // Returns the supplier company's active contact link to the person, refusing anyone else
  private static orderPerson(
    contact: SupplierOrderingPool['contact'],
    personPartyId: string,
  ): NonNullable<SupplierOrdering['person']> {
    if (!contact?.isActive) {
      throw new BadRequestException({
        label: 'Invalid Order Contact',
        detail: contact
          ? 'The selected person is an inactive contact of this supplier. Activate the contact or pick another.'
          : 'The selected person is not a contact of this supplier. Add them on its Contacts tab first.',
        errors: [{ field: 'orderPersonId', message: contact ? 'Inactive contact' : 'Not a contact of this supplier' }],
      });
    }
    return { relationshipId: contact.relationshipId, personPartyId, name: contact.personName };
  }

  // Returns an email or phone the supplier can be ordered through: active, on the channel, and the company's own or the
  // picked person's (any active contact's when no person is given)
  private static orderCommunication(
    pool: SupplierOrderingPool,
    row: SupplierOrderCommunicationRecord | null,
    personPartyId: string | null | undefined,
    communicationId: string,
    channel: PartyCommunicationChannel,
  ): SupplierOrderCommunication {
    const target = ORDER_COMMUNICATION_PICKS[channel as keyof typeof ORDER_COMMUNICATION_PICKS];
    const ownerAllowed =
      row &&
      (row.partyId === pool.supplierPartyId ||
        (personPartyId === undefined ? row.isOwnerActiveContact : row.partyId === personPartyId));
    const failure = !ownerAllowed
      ? {
          detail: `The selected ${target.noun} belongs to neither this supplier nor its order contact.`,
          message: 'Not the supplier’s or its order contact’s',
        }
      : row.channel !== channel
        ? { detail: `The selected value is not an ${target.noun}.`, message: `Not an ${target.noun}` }
        : !row.isActive
          ? {
              detail: `The selected ${target.noun} is inactive. Pick an active one.`,
              message: `Inactive ${target.noun}`,
            }
          : undefined;
    if (failure || !row) {
      throw new BadRequestException({
        label: target.label,
        detail: failure?.detail,
        errors: [{ field: target.field, message: failure?.message ?? 'Not found' }],
      });
    }
    return { communicationId, partyId: row.partyId, value: row.value };
  }

  // Returns one of the supplier company's active addresses, refusing any other
  private static orderAddress(pool: SupplierOrderingPool, addressId: string): NonNullable<SupplierOrdering['address']> {
    const row = pool.address;
    const isOwn = row?.partyId === pool.supplierPartyId;
    if (!row || !isOwn || !row.isActive) {
      throw new BadRequestException({
        label: 'Invalid Order Address',
        detail: isOwn
          ? 'The selected address is inactive. Pick an active one.'
          : "The selected address is not one of this supplier's addresses.",
        errors: [{ field: 'orderAddressId', message: isOwn ? 'Inactive address' : 'Not the supplier’s address' }],
      });
    }
    return { addressId, address: row.address };
  }
}
