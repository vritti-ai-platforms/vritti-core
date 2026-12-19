import type { Address } from '@vritti/api-sdk/address';
import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  foreignKey,
  index,
  jsonb,
  smallint,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  messagingAppEnum,
  partyBankAccountHolderTypeEnum,
  partyCommunicationChannelEnum,
  partyFunctionTypeEnum,
  partyLicenseTypeEnum,
  partyTypeEnum,
  socialPlatformEnum,
  taxRegistrationSchemeEnum,
} from './enums';
import { taxJurisdictions } from './tax-jurisdictions';

export const parties = commerceSchema.table(
  'parties',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyType: partyTypeEnum('party_type').notNull(),
    displayName: varchar('display_name', { length: 255 }).notNull(),
    legalName: varchar('legal_name', { length: 255 }),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    firstName: varchar('first_name', { length: 120 }),
    lastName: varchar('last_name', { length: 120 }),
    legalEntityId: uuid('legal_entity_id'),
    fiscalYearStartMonth: smallint('fiscal_year_start_month'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_parties_org').on(table.organizationId),
    index('idx_parties_type').on(table.partyType),
    uniqueIndex('uq_parties_org_legal_entity')
      .on(table.organizationId, table.legalEntityId)
      .where(sql`legal_entity_id IS NOT NULL`),
    check('parties_legal_entity_company_chk', sql`legal_entity_id IS NULL OR party_type = 'COMPANY'`),
    check('parties_company_legal_name_chk', sql`party_type <> 'COMPANY' OR legal_name IS NOT NULL`),
    check(
      'parties_fiscal_year_start_month_chk',
      sql`(${table.legalEntityId} IS NULL AND ${table.fiscalYearStartMonth} IS NULL) OR (${table.legalEntityId} IS NOT NULL AND ${table.fiscalYearStartMonth} BETWEEN 1 AND 12)`,
    ),
    orgIsolationPolicy(),
  ],
);

export type Party = typeof parties.$inferSelect;
export type NewParty = typeof parties.$inferInsert;

export const partyAddresses = commerceSchema.table(
  'party_addresses',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    address: jsonb('address').$type<Address>().notNull(),
    countryCode: varchar('country_code', { length: 2 })
      .notNull()
      .generatedAlwaysAs((): SQL => addressPart(partyAddresses.address, 'countryCode')),
    region: varchar('region', { length: 120 }).generatedAlwaysAs(
      (): SQL => addressPart(partyAddresses.address, 'region'),
    ),
    city: varchar('city', { length: 120 }).generatedAlwaysAs((): SQL => addressPart(partyAddresses.address, 'city')),
    postalCode: varchar('postal_code', { length: 20 }).generatedAlwaysAs(
      (): SQL => addressPart(partyAddresses.address, 'postalCode'),
    ),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_addresses_party_id').on(table.partyId, table.id),
    index('idx_party_addresses_party').on(table.partyId),
    check('party_addresses_address_chk', sql`${table.address} ?& array['countryCode', 'line1']`),
    orgIsolationPolicy(),
  ],
);

export type PartyAddress = typeof partyAddresses.$inferSelect;
export type NewPartyAddress = typeof partyAddresses.$inferInsert;

// One part of an address stored as jsonb, as text (empty when the address lacks it)
export function addressPart(address: AnyPgColumn, part: keyof Address): SQL<string | null> {
  return sql<string | null>`(${address} ->> ${sql.raw(`'${part}'`)})`;
}

// An address on one line — its lines, locality, city, region and postal code, and country — skipping the parts it
// lacks; for a picker's label, where the address can't be laid out per country
export function partyAddressLine(address: AnyPgColumn): SQL<string> {
  const part = (name: keyof Address) => addressPart(address, name);
  return sql<string>`concat_ws(', ', ${part('line1')}, ${part('line2')}, ${part('dependentLocality')}, ${part('city')},
    nullif(concat_ws(' ', ${part('region')}, ${part('postalCode')}), ''), ${part('countryCode')})`;
}

// Identifier types with no number format, kept as typed: a person may hold any, a company only OTHER. Every other type
// is a format code from @vritti/country-rules that identifies the party in its country (PAN, AADHAAR, EIN, LEI, …)
export const GeneralIdentifierTypeValues = {
  PASSPORT: 'PASSPORT',
  DRIVING_LICENSE: 'DRIVING_LICENSE',
  NATIONAL_ID: 'NATIONAL_ID',
  OTHER: 'OTHER',
} as const;
export type GeneralIdentifierType = (typeof GeneralIdentifierTypeValues)[keyof typeof GeneralIdentifierTypeValues];

export const partyIdentifiers = commerceSchema.table(
  'party_identifiers',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    idType: varchar('id_type', { length: 30 }).notNull(),
    idValue: varchar('id_value', { length: 100 }).notNull(),
    isPrimary: boolean('is_primary').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_identifiers_org_type_value').on(table.organizationId, table.idType, table.idValue),
    index('idx_party_identifiers_party').on(table.partyId),
    orgIsolationPolicy(),
  ],
);

export type PartyIdentifier = typeof partyIdentifiers.$inferSelect;
export type NewPartyIdentifier = typeof partyIdentifiers.$inferInsert;

export const partyRelationships = commerceSchema.table(
  'party_relationships',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    parentPartyId: uuid('parent_party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    childPartyId: uuid('child_party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    jobTitle: varchar('job_title', { length: 100 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_rel_parent_child').on(table.parentPartyId, table.childPartyId),
    unique('uq_party_rel_parent_id').on(table.parentPartyId, table.id),
    unique('uq_party_rel_parent_id_child').on(table.parentPartyId, table.id, table.childPartyId),
    index('idx_party_rel_parent').on(table.parentPartyId),
    orgIsolationPolicy(),
  ],
);

export type PartyRelationship = typeof partyRelationships.$inferSelect;
export type NewPartyRelationship = typeof partyRelationships.$inferInsert;

// The registration type of a number no format in @vritti/country-rules covers yet, kept as typed; every other type is
// a tax registration format code of the registration's country (GSTIN, VAT, ABN, TRN, …)
export const OTHER_TAX_REGISTRATION_TYPE = 'OTHER';

export const partyTaxRegistrations = commerceSchema.table(
  'party_tax_registrations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    jurisdictionId: uuid('jurisdiction_id').references(() => taxJurisdictions.id),
    registrationNumber: varchar('registration_number', { length: 50 }).notNull(),
    registrationType: varchar('registration_type', { length: 30 }).notNull(),
    scheme: taxRegistrationSchemeEnum('scheme').notNull().default('REGULAR'),
    isPrimary: boolean('is_primary').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    eInvoicingRequired: boolean('e_invoicing_required').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_tax_reg_party_country_juris')
      .on(table.partyId, table.countryCode, table.jurisdictionId)
      .nullsNotDistinct(),
    unique('uq_party_tax_reg_org_number').on(table.organizationId, table.registrationNumber),
    index('idx_party_tax_reg_party').on(table.partyId),
    orgIsolationPolicy(),
  ],
);

export type PartyTaxRegistration = typeof partyTaxRegistrations.$inferSelect;
export type NewPartyTaxRegistration = typeof partyTaxRegistrations.$inferInsert;

export const partyLicenses = commerceSchema.table(
  'party_licenses',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    licenseType: partyLicenseTypeEnum('license_type').notNull(),
    licenseNumber: varchar('license_number', { length: 100 }).notNull(),
    region: varchar('region', { length: 120 }),
    validTo: date('valid_to', { mode: 'string' }),
    notes: varchar('notes', { length: 500 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_licenses_org_type_number').on(table.organizationId, table.licenseType, table.licenseNumber),
    index('idx_party_licenses_party').on(table.partyId),
    orgIsolationPolicy(),
  ],
);

export type PartyLicense = typeof partyLicenses.$inferSelect;
export type NewPartyLicense = typeof partyLicenses.$inferInsert;

export const partyBankAccounts = commerceSchema.table(
  'party_bank_accounts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    accountName: varchar('account_name', { length: 255 }).notNull(),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    accountNumber: varchar('account_number', { length: 50 }).notNull(),
    iban: varchar('iban', { length: 34 }),
    // The bank's national routing key, named by country: IFSC (IN), sort code (GB), ABA routing number (US), BSB (AU)
    bankCode: varchar('bank_code', { length: 20 }),
    swiftCode: varchar('swift_code', { length: 11 }),
    bankName: varchar('bank_name', { length: 255 }).notNull(),
    branchName: varchar('branch_name', { length: 255 }),
    upiId: varchar('upi_id', { length: 100 }),
    isPrimary: boolean('is_primary').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_bank_accounts_party_number').on(table.partyId, table.accountNumber),
    unique('uq_party_bank_accounts_party_iban').on(table.partyId, table.iban),
    uniqueIndex('uq_party_bank_accounts_primary').on(table.partyId).where(sql`is_primary = true`),
    index('idx_party_bank_accounts_party').on(table.partyId),
    orgIsolationPolicy(),
  ],
);

export type PartyBankAccount = typeof partyBankAccounts.$inferSelect;
export type NewPartyBankAccount = typeof partyBankAccounts.$inferInsert;

export const partyBankAccountHolds = commerceSchema.table(
  'party_bank_account_holds',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    bankAccountId: uuid('bank_account_id')
      .notNull()
      .references(() => partyBankAccounts.id, { onDelete: 'restrict' }),
    holderType: partyBankAccountHolderTypeEnum('holder_type').notNull(),
    holderId: uuid('holder_id').notNull(),
    gatewayCode: varchar('gateway_code', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_bank_account_holds_holder').on(table.holderType, table.holderId),
    check('party_bank_account_holds_gateway_chk', sql`(holder_type = 'PAYOUT_ACCOUNT') = (gateway_code IS NOT NULL)`),
    index('idx_party_bank_account_holds_bank_account').on(table.bankAccountId),
    orgIsolationPolicy(),
  ],
);

export type PartyBankAccountHold = typeof partyBankAccountHolds.$inferSelect;
export type NewPartyBankAccountHold = typeof partyBankAccountHolds.$inferInsert;

export const partyCommunications = commerceSchema.table(
  'party_communications',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    channel: partyCommunicationChannelEnum('channel').notNull(),
    value: varchar('value', { length: 255 }).notNull(),
    isPrimary: boolean('is_primary').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_party_communications_primary').on(table.partyId, table.channel).where(sql`is_primary = true`),
    unique('uq_party_communications_party_channel_value').on(table.partyId, table.channel, table.value),
    unique('uq_party_communications_party_id').on(table.partyId, table.id),
    unique('uq_party_communications_party_id_channel').on(table.partyId, table.id, table.channel),
    index('idx_party_communications_party').on(table.partyId),
    check('party_communications_primary_channel_chk', sql`is_primary = false OR channel IN ('EMAIL', 'PHONE')`),
    index('idx_party_communications_lookup').on(table.organizationId, table.channel, sql`lower(${table.value})`),
    orgIsolationPolicy(),
  ],
);

export type PartyCommunication = typeof partyCommunications.$inferSelect;
export type NewPartyCommunication = typeof partyCommunications.$inferInsert;

export const partyCommunicationApps = commerceSchema.table(
  'party_communication_apps',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    communicationId: uuid('communication_id')
      .notNull()
      .references(() => partyCommunications.id, { onDelete: 'cascade' }),
    app: messagingAppEnum('app').notNull(),
    handle: varchar('handle', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_party_communication_apps_comm_app').on(table.communicationId, table.app),
    index('idx_party_communication_apps_comm').on(table.communicationId),
    orgIsolationPolicy(),
  ],
);

export type PartyCommunicationApp = typeof partyCommunicationApps.$inferSelect;
export type NewPartyCommunicationApp = typeof partyCommunicationApps.$inferInsert;

export const partySocialProfiles = commerceSchema.table(
  'party_social_profiles',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    platform: socialPlatformEnum('platform').notNull(),
    url: varchar('url', { length: 500 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('idx_party_social_profiles_party').on(table.partyId), orgIsolationPolicy()],
);

export type PartySocialProfile = typeof partySocialProfiles.$inferSelect;
export type NewPartySocialProfile = typeof partySocialProfiles.$inferInsert;

export const partyFunctions = commerceSchema.table(
  'party_functions',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    function: partyFunctionTypeEnum('function').notNull(),
    partyAddressId: uuid('party_address_id'),
    partyRelationshipId: uuid('party_relationship_id'),
    partyCommunicationId: uuid('party_communication_id'),
    isPrimary: boolean('is_primary').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      'party_functions_target_chk',
      sql`("function" IN ('REGISTERED','BILLING','SHIPPING') AND party_address_id IS NOT NULL AND party_relationship_id IS NULL AND party_communication_id IS NULL) OR ("function" IN ('ACCOUNTS','LOGISTICS','ESCALATION') AND party_relationship_id IS NOT NULL AND party_address_id IS NULL AND party_communication_id IS NULL)`,
    ),
    foreignKey({
      columns: [table.partyId, table.partyAddressId],
      foreignColumns: [partyAddresses.partyId, partyAddresses.id],
      name: 'fk_party_functions_address',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.partyId, table.partyRelationshipId],
      foreignColumns: [partyRelationships.parentPartyId, partyRelationships.id],
      name: 'fk_party_functions_relationship',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.partyId, table.partyCommunicationId],
      foreignColumns: [partyCommunications.partyId, partyCommunications.id],
      name: 'fk_party_functions_communication',
    }).onDelete('cascade'),
    uniqueIndex('uq_party_functions_primary')
      .on(table.partyId, table.function)
      .where(sql`is_primary = true AND party_communication_id IS NULL`),
    unique('uq_party_functions_relationship_function').on(table.partyRelationshipId, table.function),
    unique('uq_party_functions_address_function').on(table.partyAddressId, table.function),
    unique('uq_party_functions_communication_function').on(table.partyCommunicationId, table.function),
    index('idx_party_functions_party_function').on(table.partyId, table.function),
    orgIsolationPolicy(),
  ],
);

export type PartyFunction = typeof partyFunctions.$inferSelect;
export type NewPartyFunction = typeof partyFunctions.$inferInsert;
