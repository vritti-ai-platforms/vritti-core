import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, isNotNull, isNull, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type PartyTaxRegistration,
  parties,
  partyTaxRegistrations,
  rowIsReferenced,
  type TaxJurisdiction,
  taxJurisdictions,
} from '@/db/schema';

export type PartyTaxRegistrationDetail = PartyTaxRegistration & {
  jurisdictionName: string | null;
};

export type LegalEntityTaxRegistrationRow = PartyTaxRegistration & {
  legalEntityId: string;
  jurisdictionName: string | null;
  jurisdictionCode: string | null;
};

// Where a tax registration is placed: its country and, where it has one, its jurisdiction
export interface TaxRegistrationPlace {
  id: string;
  countryCode: string;
  jurisdictionId: string | null;
}

export interface PartyRegistrationPlacement {
  partyId: string;
  countryCode: string;
  jurisdictionId: string | null;
  registrationNumber: string;
  registrationType: string;
}

@Injectable()
export class PartyTaxRegistrationsDomainRepository extends PrimaryBaseRepository<typeof partyTaxRegistrations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, partyTaxRegistrations);
  }

  // Returns paginated tax registrations with their jurisdiction's name, filtered by an already-built where clause
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PartyTaxRegistrationDetail[]; count: number }> {
    return this.findAllAndCount<PartyTaxRegistrationDetail>({
      select: this.selection(),
      joins: this.leftJoins(),
      ...options,
    });
  }

  // Returns paginated registrations of legal entity parties with their legal entity and jurisdiction
  findLegalEntityRegistrations(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: LegalEntityTaxRegistrationRow[]; count: number }> {
    return this.findAllAndCount<LegalEntityTaxRegistrationRow>({
      select: this.legalEntitySelection(),
      joins: this.legalEntityJoins(),
      ...options,
    });
  }

  // Loads one registration of a legal entity party, or undefined when it is another party's or out of reach
  findLegalEntityRegistrationById(id: string): Promise<LegalEntityTaxRegistrationRow | undefined> {
    return this.findById<LegalEntityTaxRegistrationRow>(id, {
      select: this.legalEntitySelection(),
      joins: this.legalEntityJoins(),
    });
  }

  // Clears the primary flag on a party's other registrations, so at most one stays primary
  // Where each of the given active registrations is placed
  findPlaces(ids: string[]): Promise<TaxRegistrationPlace[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        id: partyTaxRegistrations.id,
        countryCode: partyTaxRegistrations.countryCode,
        jurisdictionId: partyTaxRegistrations.jurisdictionId,
      })
      .from(partyTaxRegistrations)
      .where(and(inArray(partyTaxRegistrations.id, ids), eq(partyTaxRegistrations.isActive, true)));
  }

  async clearPrimary(partyId: string, exceptId: string): Promise<void> {
    await this.db
      .update(partyTaxRegistrations)
      .set({ isPrimary: false })
      .where(and(eq(partyTaxRegistrations.partyId, partyId), ne(partyTaxRegistrations.id, exceptId)));
  }

  // Reports which unique keys a party registration would collide on, in one pass: a party holds one registration per
  // country and jurisdiction, and a number is recorded once per organization
  async findConflicts(
    registration: PartyRegistrationPlacement,
    excludeId?: string,
  ): Promise<{ placeTaken: boolean; numberTaken: boolean }> {
    const placeMatch = and(
      eq(partyTaxRegistrations.partyId, registration.partyId),
      eq(partyTaxRegistrations.countryCode, registration.countryCode),
      registration.jurisdictionId
        ? eq(partyTaxRegistrations.jurisdictionId, registration.jurisdictionId)
        : isNull(partyTaxRegistrations.jurisdictionId),
    );
    const numberMatch = eq(partyTaxRegistrations.registrationNumber, registration.registrationNumber);

    const [row] = await this.db
      .select({
        placeTaken: sql<boolean>`coalesce(bool_or(${placeMatch}), false)`,
        numberTaken: sql<boolean>`coalesce(bool_or(${numberMatch}), false)`,
      })
      .from(partyTaxRegistrations)
      .where(and(or(placeMatch, numberMatch), excludeId ? ne(partyTaxRegistrations.id, excludeId) : undefined));

    return row ?? { placeTaken: false, numberTaken: false };
  }

  // Rejects a party registration that would collide with another one of the party's or the organization's
  async assertNoConflicts(
    registration: PartyRegistrationPlacement,
    jurisdiction: TaxJurisdiction | null,
    excludeId?: string,
  ): Promise<void> {
    const { placeTaken, numberTaken } = await this.findConflicts(registration, excludeId);
    if (placeTaken) {
      throw new ConflictException({
        label: 'Already Registered There',
        detail: jurisdiction
          ? `This party already has a registration in ${jurisdiction.name}. Edit that registration instead.`
          : `This party already has a national registration in ${registration.countryCode}. Edit that registration instead.`,
        errors: [{ field: jurisdiction ? 'jurisdictionId' : 'countryCode', message: 'Already registered here' }],
      });
    }
    if (numberTaken) {
      throw new ConflictException({
        label: 'Already Registered',
        detail: `"${registration.registrationNumber}" is already recorded against a party in this organization.`,
        errors: [{ field: 'registrationNumber', message: 'Already in use' }],
      });
    }
  }

  // A party's active registration for a region of a country: the one placed in that region before one for the whole
  // country, none when it holds neither
  async findActiveForRegion(
    partyId: string,
    countryCode: string,
    region: string | undefined,
  ): Promise<PartyTaxRegistration | undefined> {
    const national = isNull(partyTaxRegistrations.jurisdictionId);
    const [registration] = await this.db
      .select(getColumns(partyTaxRegistrations))
      .from(partyTaxRegistrations)
      .leftJoin(taxJurisdictions, eq(taxJurisdictions.id, partyTaxRegistrations.jurisdictionId))
      .where(
        and(
          eq(partyTaxRegistrations.partyId, partyId),
          eq(partyTaxRegistrations.countryCode, countryCode),
          eq(partyTaxRegistrations.isActive, true),
          region === undefined ? national : or(national, eq(taxJurisdictions.name, region)),
        ),
      )
      .orderBy(national)
      .limit(1);
    return registration;
  }

  // Whether any document names the registration (a customer or supplier billing), past row-level security
  async isOnDocuments(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ referenced: sql<boolean>`${rowIsReferenced(partyTaxRegistrations, id)}` })
      .from(partyTaxRegistrations)
      .where(eq(partyTaxRegistrations.id, id));
    return row?.referenced ?? false;
  }

  // Returns a party's active tax registrations as select options, primary first
  findOptionsForSelect(partyId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: partyTaxRegistrations.id } },
      label: {
        default: 'registrationNumber',
        allowed: { registrationNumber: partyTaxRegistrations.registrationNumber },
      },
      description: {
        default: 'registrationType',
        allowed: { registrationType: partyTaxRegistrations.registrationType },
      },
      additionals: {
        allowed: {
          isPrimary: partyTaxRegistrations.isPrimary,
          registrationType: partyTaxRegistrations.registrationType,
        },
      },
      searchKeys: ['registrationNumber'],
      orderBy: {
        default: 'primary',
        allowed: {
          primary: [
            { by: partyTaxRegistrations.isPrimary, direction: 'desc' },
            partyTaxRegistrations.registrationNumber,
          ],
          number: partyTaxRegistrations.registrationNumber,
        },
      },
      where: { partyId, isActive: true },
    });
  }

  // Selects a registration with its jurisdiction's name — null for a national registration
  private selection() {
    return {
      ...getColumns(partyTaxRegistrations),
      jurisdictionName: taxJurisdictions.name,
    };
  }

  // Selects a registration with its party's legal entity and its jurisdiction's name and code
  private legalEntitySelection() {
    return {
      ...getColumns(partyTaxRegistrations),
      legalEntityId: sql<string>`${parties.legalEntityId}`,
      jurisdictionName: taxJurisdictions.name,
      jurisdictionCode: taxJurisdictions.code,
    };
  }

  // Joins the party — only a legal entity's — and the jurisdiction, which a national registration does not name
  private legalEntityJoins() {
    return [
      {
        table: parties,
        on: and(eq(parties.id, partyTaxRegistrations.partyId), isNotNull(parties.legalEntityId)),
        type: 'inner' as const,
      },
      ...this.leftJoins(),
    ];
  }

  // Joins the jurisdiction, which a national registration does not name
  private leftJoins() {
    return [{ table: taxJurisdictions, on: eq(taxJurisdictions.id, partyTaxRegistrations.jurisdictionId) }];
  }
}
