import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, exists, inArray, isNull, or, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import {
  currentLegalEntityId,
  currentPurchasingOrgId,
  currentSiteId,
  type PartyCommunicationChannel,
  PartyCommunicationChannelValues,
  PartyFunctionTypeValues,
  partyCommunications,
  partyFunctions,
  partyRelationships,
  partyTaxRegistrations,
  paymentTerms,
  readPurchasingOrgIds,
  type Supplier,
  type SupplierPurchasingOrg,
  sitePurchasingSettings,
  supplierLegalEntities,
  supplierPurchasingOrgs,
  suppliers,
} from '@/db/schema';

const ORDER_COMMUNICATION_FIELDS = {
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

export type SupplierTermsContextRecord = {
  supplierId: string;
  siteId: string;
  isActive: boolean;
  purchasingBlocked: boolean;
  postingBlocked: boolean;
  legalEntityId: string | null;
  legalEntityRecordActive: boolean | null;
  legalEntityPostingBlocked: boolean | null;
  legalEntityPaymentBlocked: boolean | null;
  legalEntityBankAccountId: string | null;
  quarantineLocationId: string | null;
  partyTaxRegistrationId: string | null;
};

export type SupplierTermsScope = { purchasingOrganizationId?: string; legalEntityId?: string };

export interface SupplierTermsPicks {
  paymentTermId?: string;
  orderRelationshipId?: string | null;
  orderEmailCommunicationId?: string;
  orderPhoneCommunicationId?: string;
}

@Injectable()
export class SupplierTermsDomainRepository extends PrimaryBaseRepository<typeof supplierPurchasingOrgs> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierPurchasingOrgs);
  }

  // Loads a supplier row
  async findSupplier(supplierId: string): Promise<Supplier | undefined> {
    const [row] = await this.db.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1);
    return row;
  }

  // Loads the supplier's central flags with its record at the site's legal entity (the one named, else the request's),
  // the site's quarantine location, and the registration the supplier bills from: its primary active one, else its
  // oldest active one
  async findTermsContext(
    supplierId: string,
    siteId: string | undefined,
    legalEntityId: string | null,
  ): Promise<SupplierTermsContextRecord | undefined> {
    const site = sql<string>`coalesce(${siteId ?? null}::uuid, ${currentSiteId()})`;
    const legalEntity = sql<string | null>`coalesce(${legalEntityId}::uuid, ${currentLegalEntityId()})`;
    const [row] = await this.db
      .select({
        supplierId: suppliers.id,
        siteId: site,
        isActive: suppliers.isActive,
        purchasingBlocked: suppliers.purchasingBlocked,
        postingBlocked: suppliers.postingBlocked,
        legalEntityId: legalEntity,
        legalEntityRecordActive: supplierLegalEntities.isActive,
        legalEntityPostingBlocked: supplierLegalEntities.postingBlocked,
        legalEntityPaymentBlocked: supplierLegalEntities.paymentBlocked,
        legalEntityBankAccountId: supplierLegalEntities.partyBankAccountId,
        quarantineLocationId: sitePurchasingSettings.quarantineLocationId,
        partyTaxRegistrationId: sql<string | null>`(${this.db
          .select({ id: partyTaxRegistrations.id })
          .from(partyTaxRegistrations)
          .where(and(eq(partyTaxRegistrations.partyId, suppliers.partyId), eq(partyTaxRegistrations.isActive, true)))
          .orderBy(desc(partyTaxRegistrations.isPrimary), asc(partyTaxRegistrations.createdAt))
          .limit(1)})`,
      })
      .from(suppliers)
      .leftJoin(
        supplierLegalEntities,
        and(eq(supplierLegalEntities.supplierId, suppliers.id), eq(supplierLegalEntities.legalEntityId, legalEntity)),
      )
      .leftJoin(sitePurchasingSettings, eq(sitePurchasingSettings.siteId, site))
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    return row;
  }

  // Loads the supplier's record in the site's purchasing org: the one named, else the request's purchasing org, else the
  // first the workspace reads (a site's standard purchasing org first)
  async findPurchasingOrgTerms(
    supplierId: string,
    purchasingOrganizationId: string | null,
  ): Promise<SupplierPurchasingOrg | undefined> {
    const named = sql`coalesce(${purchasingOrganizationId}::uuid, ${currentPurchasingOrgId()})`;
    const [row] = await this.db
      .select()
      .from(supplierPurchasingOrgs)
      .where(
        and(
          eq(supplierPurchasingOrgs.supplierId, supplierId),
          or(isNull(named), eq(supplierPurchasingOrgs.purchasingOrganizationId, named)),
        ),
      )
      .orderBy(
        sql`array_position(${readPurchasingOrgIds()}, ${supplierPurchasingOrgs.purchasingOrganizationId}) nulls last`,
        asc(supplierPurchasingOrgs.purchasingOrganizationId),
      )
      .limit(1);
    return row;
  }

  // Returns the approvers of the purchasing org records with the given ids
  findPurchasingOrgApprovers(ids: string[]): Promise<{ id: string; approverUserIds: string[] }[]> {
    return this.db
      .select({ id: supplierPurchasingOrgs.id, approverUserIds: supplierPurchasingOrgs.approverUserIds })
      .from(supplierPurchasingOrgs)
      .where(inArray(supplierPurchasingOrgs.id, ids));
  }

  // Rejects any of the given picks that does not belong to the supplier's party or is unusable
  async assertPicksUsable(partyId: string, picks: SupplierTermsPicks): Promise<void> {
    if (picks.paymentTermId) await this.assertPaymentTermUsable(picks.paymentTermId);
    if (picks.orderRelationshipId) {
      await this.assertOrderRelationshipBelongsToParty(picks.orderRelationshipId, partyId);
    }
    if (picks.orderEmailCommunicationId) {
      await this.assertOrderCommunicationUsable(
        picks.orderEmailCommunicationId,
        partyId,
        PartyCommunicationChannelValues.EMAIL,
      );
    }
    if (picks.orderPhoneCommunicationId) {
      await this.assertOrderCommunicationUsable(
        picks.orderPhoneCommunicationId,
        partyId,
        PartyCommunicationChannelValues.PHONE,
      );
    }
  }

  // Rejects an order email or phone that is not an active ORDERING communication of the supplier's party on that channel
  async assertOrderCommunicationUsable(
    communicationId: string,
    partyId: string,
    channel: PartyCommunicationChannel,
  ): Promise<void> {
    const target = ORDER_COMMUNICATION_FIELDS[channel as keyof typeof ORDER_COMMUNICATION_FIELDS];
    const [row] = await this.db
      .select({
        partyId: partyCommunications.partyId,
        channel: partyCommunications.channel,
        isActive: partyCommunications.isActive,
        isOrdering: exists(
          this.db
            .select({ one: sql`1` })
            .from(partyFunctions)
            .where(
              and(
                eq(partyFunctions.partyCommunicationId, partyCommunications.id),
                eq(partyFunctions.function, PartyFunctionTypeValues.ORDERING),
              ),
            ),
        ),
      })
      .from(partyCommunications)
      .where(eq(partyCommunications.id, communicationId))
      .limit(1);

    const failure =
      !row || row.partyId !== partyId
        ? {
            detail: `The selected ${target.noun} does not belong to this supplier.`,
            message: 'Not a contact of this supplier',
          }
        : row.channel !== channel
          ? { detail: `The selected value is not an ${target.noun}.`, message: `Not an ${target.noun}` }
          : !row.isActive
            ? {
                detail: `The selected ${target.noun} is inactive. Pick an active one.`,
                message: `Inactive ${target.noun}`,
              }
            : !row.isOrdering
              ? {
                  detail: `The selected ${target.noun} is not marked for ordering on the supplier.`,
                  message: 'Not marked for ordering',
                }
              : undefined;
    if (!failure) return;
    throw new BadRequestException({
      label: target.label,
      detail: failure.detail,
      errors: [{ field: target.field, message: failure.message }],
    });
  }

  // Rejects payment-term picks that do not exist or are still drafts
  async assertPaymentTermUsable(paymentTermId: string): Promise<void> {
    const [term] = await this.db
      .select({ isPublished: paymentTerms.isPublished })
      .from(paymentTerms)
      .where(eq(paymentTerms.id, paymentTermId))
      .limit(1);
    if (term?.isPublished) return;
    throw new BadRequestException({
      label: 'Invalid Payment Term',
      detail: term
        ? 'The selected payment term is a draft. Pick a published payment term.'
        : 'The selected payment term does not exist.',
      errors: [{ field: 'paymentTermId', message: term ? 'Payment term is not published' : 'Payment term not found' }],
    });
  }

  // Rejects order-contact picks that are not a relationship of this party or do not hold the ORDER function
  async assertOrderRelationshipBelongsToParty(relationshipId: string, partyId: string): Promise<void> {
    const [relationship] = await this.db
      .select({
        parentPartyId: partyRelationships.parentPartyId,
        hasOrderFunction: exists(
          this.db
            .select({ one: sql`1` })
            .from(partyFunctions)
            .where(
              and(
                eq(partyFunctions.partyRelationshipId, partyRelationships.id),
                eq(partyFunctions.function, PartyFunctionTypeValues.ORDER),
              ),
            ),
        ),
      })
      .from(partyRelationships)
      .where(eq(partyRelationships.id, relationshipId))
      .limit(1);
    if (!relationship || relationship.parentPartyId !== partyId) {
      throw new BadRequestException({
        label: 'Invalid Order Contact',
        detail: 'The selected order contact does not belong to this supplier.',
        errors: [{ field: 'orderRelationshipId', message: 'Not a contact of this supplier' }],
      });
    }
    if (!relationship.hasOrderFunction) {
      throw new BadRequestException({
        label: 'Invalid Order Contact',
        detail: 'The selected contact is not marked as an order contact.',
        errors: [{ field: 'orderRelationshipId', message: 'Not an order contact' }],
      });
    }
  }
}
