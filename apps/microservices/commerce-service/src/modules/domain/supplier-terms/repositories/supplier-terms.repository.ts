import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  currentLegalEntityId,
  currentSiteId,
  type PartyCommunicationChannel,
  parties,
  partyAddresses,
  partyAddressLine,
  partyCommunications,
  partyRelationships,
  partyTaxRegistrations,
  paymentTerms,
  type Supplier,
  type SupplierPoEnrollment,
  sitePurchasingSettings,
  supplierLeEnrollments,
  supplierPoEnrollmentSiteTerms,
  supplierPoEnrollments,
  suppliers,
} from '@/db/schema';

export type SupplierTermsContextRecord = {
  supplierId: string;
  siteId: string;
  // The site of ours the supplier is; null for an outside supplier
  supplyingSiteId: string | null;
  // The legal entity the supplier's party is, when it is one of ours
  supplyingLegalEntityId: string | null;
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

export type SupplierTermsScope = { purchasingOrganizationId: string; legalEntityId?: string };

export type SupplierPurchasingOrgTerms = SupplierPoEnrollment & {
  // The payment term the receiving site has of its own when one of our own sites supplies it
  sitePaymentTermId: string | null;
  orderContactName: string | null;
  orderEmail: string | null;
  orderPhone: string | null;
  orderAddress: Address | null;
};

// What a supplier's order picks point at, read in one query: the supplier's party, the picked person's contact link to
// it, each picked email and phone with whether its owner is an active contact of it, the picked address, and the payment
// term; a part not asked for, or not found, is null
export type SupplierOrderingPool = {
  supplierPartyId: string;
  contact: { relationshipId: string; isActive: boolean; personName: string } | null;
  email: SupplierOrderCommunicationRecord | null;
  phone: SupplierOrderCommunicationRecord | null;
  address: { partyId: string; isActive: boolean; address: Address } | null;
  paymentTerm: { isPublished: boolean } | null;
};

export type SupplierOrderCommunicationRecord = {
  partyId: string;
  channel: PartyCommunicationChannel;
  value: string;
  isActive: boolean;
  isOwnerActiveContact: boolean;
};

export type SupplierOrderingPoolIds = {
  personPartyId?: string | null;
  emailCommunicationId?: string | null;
  phoneCommunicationId?: string | null;
  addressId?: string | null;
  paymentTermId?: string | null;
};

const orderPerson = alias(parties, 'st_order_person');
const supplierParty = alias(parties, 'terms_supplier_party');
const orderEmail = alias(partyCommunications, 'st_order_email');
const orderPhone = alias(partyCommunications, 'st_order_phone');
const orderAddress = alias(partyAddresses, 'st_order_address');
const poolContact = alias(partyRelationships, 'st_pool_contact');
const poolPerson = alias(parties, 'st_pool_person');
const poolEmail = alias(partyCommunications, 'st_pool_email');
const poolEmailOwner = alias(partyRelationships, 'st_pool_email_owner');
const poolPhone = alias(partyCommunications, 'st_pool_phone');
const poolPhoneOwner = alias(partyRelationships, 'st_pool_phone_owner');
const poolAddress = alias(partyAddresses, 'st_pool_address');

// Joins a row by id only when one is asked for
function idMatches(column: AnyPgColumn, id: string | null | undefined): SQL {
  return id ? eq(column, id) : sql`false`;
}

@Injectable()
export class SupplierTermsDomainRepository extends PrimaryBaseRepository<typeof supplierPoEnrollments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierPoEnrollments);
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
        supplyingSiteId: suppliers.supplyingSiteId,
        supplyingLegalEntityId: supplierParty.legalEntityId,
        isActive: suppliers.isActive,
        purchasingBlocked: suppliers.purchasingBlocked,
        postingBlocked: suppliers.postingBlocked,
        legalEntityId: legalEntity,
        legalEntityRecordActive: supplierLeEnrollments.isActive,
        legalEntityPostingBlocked: supplierLeEnrollments.postingBlocked,
        legalEntityPaymentBlocked: supplierLeEnrollments.paymentBlocked,
        legalEntityBankAccountId: supplierLeEnrollments.preferredBankAccountId,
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
        supplierLeEnrollments,
        and(eq(supplierLeEnrollments.supplierId, suppliers.id), eq(supplierLeEnrollments.legalEntityId, legalEntity)),
      )
      .innerJoin(supplierParty, eq(supplierParty.id, suppliers.partyId))
      .leftJoin(sitePurchasingSettings, eq(sitePurchasingSettings.siteId, site))
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    return row;
  }

  // Loads the supplier's record in a purchasing org with the text of its order contact, email, phone and address, and
  // the payment term the site (the request's when none is named) has of its own
  async findPurchasingOrgTerms(
    supplierId: string,
    purchasingOrganizationId: string,
    siteId: string | undefined,
  ): Promise<SupplierPurchasingOrgTerms | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(supplierPoEnrollments),
        sitePaymentTermId: supplierPoEnrollmentSiteTerms.paymentTermId,
        orderContactName: orderPerson.displayName,
        orderEmail: orderEmail.value,
        orderPhone: orderPhone.value,
        orderAddress: orderAddress.address,
      })
      .from(supplierPoEnrollments)
      .leftJoin(
        supplierPoEnrollmentSiteTerms,
        and(
          eq(supplierPoEnrollmentSiteTerms.supplierPoEnrollmentId, supplierPoEnrollments.id),
          sql`${supplierPoEnrollmentSiteTerms.receivingSiteId} = coalesce(${siteId ?? null}::uuid, ${currentSiteId()})`,
        ),
      )
      .leftJoin(orderPerson, eq(orderPerson.id, supplierPoEnrollments.orderPersonPartyId))
      .leftJoin(orderEmail, eq(orderEmail.id, supplierPoEnrollments.orderEmailCommunicationId))
      .leftJoin(orderPhone, eq(orderPhone.id, supplierPoEnrollments.orderPhoneCommunicationId))
      .leftJoin(orderAddress, eq(orderAddress.id, supplierPoEnrollments.orderAddressId))
      .where(
        and(
          eq(supplierPoEnrollments.supplierId, supplierId),
          eq(supplierPoEnrollments.purchasingOrganizationId, purchasingOrganizationId),
        ),
      )
      .limit(1);
    return row as SupplierPurchasingOrgTerms | undefined;
  }

  // Returns the approvers of the purchasing org records with the given ids
  findPurchasingOrgApprovers(ids: string[]): Promise<{ id: string; approverUserIds: string[] }[]> {
    return this.db
      .select({ id: supplierPoEnrollments.id, approverUserIds: supplierPoEnrollments.approverUserIds })
      .from(supplierPoEnrollments)
      .where(inArray(supplierPoEnrollments.id, ids));
  }

  // Reads everything a supplier's order picks point at in one query: its party, the person's contact link to it, each
  // email and phone (with whether its owner is an active contact of the supplier), the address and the payment term;
  // undefined when the supplier does not exist
  async findOrderingPool(supplierId: string, ids: SupplierOrderingPoolIds): Promise<SupplierOrderingPool | undefined> {
    const ownerJoin = (
      ownerParent: AnyPgColumn,
      ownerChild: AnyPgColumn,
      ownerActive: AnyPgColumn,
      owner: AnyPgColumn,
    ) => and(eq(ownerParent, suppliers.partyId), eq(ownerChild, owner), eq(ownerActive, true));
    const [row] = await this.db
      .select({
        supplierPartyId: suppliers.partyId,
        contactRelationshipId: poolContact.id,
        contactIsActive: poolContact.isActive,
        contactPersonName: poolPerson.displayName,
        emailPartyId: poolEmail.partyId,
        emailChannel: poolEmail.channel,
        emailValue: poolEmail.value,
        emailIsActive: poolEmail.isActive,
        emailOwnerIsActiveContact: sql<boolean>`${poolEmailOwner.id} IS NOT NULL`,
        phonePartyId: poolPhone.partyId,
        phoneChannel: poolPhone.channel,
        phoneValue: poolPhone.value,
        phoneIsActive: poolPhone.isActive,
        phoneOwnerIsActiveContact: sql<boolean>`${poolPhoneOwner.id} IS NOT NULL`,
        addressPartyId: poolAddress.partyId,
        addressIsActive: poolAddress.isActive,
        address: poolAddress.address,
        paymentTermIsPublished: paymentTerms.isPublished,
      })
      .from(suppliers)
      .leftJoin(
        poolContact,
        and(eq(poolContact.parentPartyId, suppliers.partyId), idMatches(poolContact.childPartyId, ids.personPartyId)),
      )
      .leftJoin(poolPerson, eq(poolPerson.id, poolContact.childPartyId))
      .leftJoin(poolEmail, idMatches(poolEmail.id, ids.emailCommunicationId))
      .leftJoin(
        poolEmailOwner,
        ownerJoin(
          poolEmailOwner.parentPartyId,
          poolEmailOwner.childPartyId,
          poolEmailOwner.isActive,
          poolEmail.partyId,
        ),
      )
      .leftJoin(poolPhone, idMatches(poolPhone.id, ids.phoneCommunicationId))
      .leftJoin(
        poolPhoneOwner,
        ownerJoin(
          poolPhoneOwner.parentPartyId,
          poolPhoneOwner.childPartyId,
          poolPhoneOwner.isActive,
          poolPhone.partyId,
        ),
      )
      .leftJoin(poolAddress, idMatches(poolAddress.id, ids.addressId))
      .leftJoin(paymentTerms, idMatches(paymentTerms.id, ids.paymentTermId))
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    if (!row) return undefined;
    const communication = (
      partyId: string | null,
      channel: PartyCommunicationChannel | null,
      value: string | null,
      isActive: boolean | null,
      isOwnerActiveContact: boolean,
    ): SupplierOrderCommunicationRecord | null =>
      partyId && channel && value !== null && isActive !== null
        ? { partyId, channel, value, isActive, isOwnerActiveContact }
        : null;
    return {
      supplierPartyId: row.supplierPartyId,
      contact:
        row.contactRelationshipId && row.contactIsActive !== null && row.contactPersonName !== null
          ? {
              relationshipId: row.contactRelationshipId,
              isActive: row.contactIsActive,
              personName: row.contactPersonName,
            }
          : null,
      email: communication(
        row.emailPartyId,
        row.emailChannel,
        row.emailValue,
        row.emailIsActive,
        row.emailOwnerIsActiveContact,
      ),
      phone: communication(
        row.phonePartyId,
        row.phoneChannel,
        row.phoneValue,
        row.phoneIsActive,
        row.phoneOwnerIsActiveContact,
      ),
      address:
        row.addressPartyId && row.addressIsActive !== null && row.address !== null
          ? { partyId: row.addressPartyId, isActive: row.addressIsActive, address: row.address }
          : null,
      paymentTerm: row.paymentTermIsPublished === null ? null : { isPublished: row.paymentTermIsPublished },
    };
  }
}
