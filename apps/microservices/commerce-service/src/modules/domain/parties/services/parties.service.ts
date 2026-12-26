import { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import { PartySocialProfilesDomainService } from '@domain/party-social-profiles/services/party-social-profiles.service';
import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TablePageRequest, type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, isNotNull } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type SelectModeQueryOf,
  type SelectOptionsQueryDto,
  type SelectQueryResult,
  selectPageOptions,
} from '@vritti/api-sdk/select';
import {
  type Party,
  PartyCommunicationChannelValues,
  type PartyTaxRegistration,
  type PartyType,
  PartyTypeValues,
  parties,
  partyTaxRegistrations,
  type TaxJurisdiction,
} from '@/db/schema';
import { CompanyDto } from '../dto/entity/company.dto';
import { CompanyCountsDto } from '../dto/entity/company-counts.dto';
import { LegalEntityTaxRegistrationDto } from '../dto/entity/legal-entity-tax-registration.dto';
import { LegalEntityTradeNameDto } from '../dto/entity/legal-entity-trade-name.dto';
import { PartyTaxRegistrationDto } from '../dto/entity/party-tax-registration.dto';
import { PersonDto } from '../dto/entity/person.dto';
import { PersonCountsDto } from '../dto/entity/person-counts.dto';
import type { CreatePartyRegistrationDto } from '../dto/request/create-party-registration.dto';
import type { EnsureLegalEntityPartyDto } from '../dto/request/ensure-legal-entity-party.dto';
import {
  COMPANY_SELECT_MODES,
  CompanySelectModeValues,
  PARTY_SELECT_MODES,
  PartySelectModeValues,
  PERSON_SELECT_MODES,
  PersonSelectModeValues,
} from '../dto/request/parties-select-query.dto';
import type { UpdateCompanyRegistrationDto } from '../dto/request/update-company-registration.dto';
import { type CheckedRegistrationNumber, checkRegistrationNumber } from '../registration-numbers';
import {
  emailComm,
  PartiesDomainRepository,
  type PartyDetail,
  PartyDetailValues,
  phoneComm,
} from '../repositories/parties.repository';
import {
  type PartyRegistrationPlacement,
  PartyTaxRegistrationsDomainRepository,
  type TaxRegistrationPlace,
} from '../repositories/party-tax-registrations.repository';

export interface CreatePartyInput {
  partyType: PartyType;
  displayName?: string | null;
  email?: string | null;
  phone?: string | null;
  legalName?: string | null;
  countryCode: string;
  website?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export interface UpdatePartyInput {
  displayName?: string;
  email?: string | null;
  phone?: string | null;
  legalName?: string | null;
  countryCode?: string;
  website?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export const LegalEntityPartyOutcomeValues = {
  CREATED: 'CREATED',
  UPDATED: 'UPDATED',
  UNCHANGED: 'UNCHANGED',
} as const;
export type LegalEntityPartyOutcome =
  (typeof LegalEntityPartyOutcomeValues)[keyof typeof LegalEntityPartyOutcomeValues];

// What a legal entity sells under at one of its sites: its party, the month its fiscal year starts, its registration for
// the site's region (none when it holds none there) and its address there (none when it keeps none)
export interface LegalEntitySeller {
  partyId: string;
  fiscalYearStartMonth: number;
  registrationId: string | null;
  address: Address | null;
}

export interface EnsuredLegalEntityParty {
  partyId: string;
  outcome: LegalEntityPartyOutcome;
}

const DETAIL_NAMES: Record<PartyDetail, string> = {
  [PartyDetailValues.ADDRESS]: 'Address',
  [PartyDetailValues.COMMUNICATION]: 'Communication',
  [PartyDetailValues.CONTACT]: 'Contact',
  [PartyDetailValues.IDENTIFIER]: 'Identifier',
  [PartyDetailValues.LICENSE]: 'License',
  [PartyDetailValues.REGISTRATION]: 'Tax registration',
  [PartyDetailValues.BANK_ACCOUNT]: 'Bank account',
  [PartyDetailValues.SOCIAL_PROFILE]: 'Social profile',
};

interface CreatedParty {
  party: Party;
  email: string | null;
  phone: string | null;
  website: string | null;
}

@Injectable()
export class PartiesDomainService {
  private readonly logger = new Logger(PartiesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    displayName: { column: parties.displayName, type: 'string' },
    email: { column: emailComm.value, type: 'string' },
    phone: { column: phoneComm.value, type: 'string' },
  };

  private static readonly REGISTRATION_FIELD_MAP: FieldMap = {
    registrationNumber: { column: partyTaxRegistrations.registrationNumber, type: 'string' },
    registrationType: { column: partyTaxRegistrations.registrationType, type: 'string' },
    scheme: { column: partyTaxRegistrations.scheme, type: 'string' },
    countryCode: { column: partyTaxRegistrations.countryCode, type: 'string' },
    isPrimary: { column: partyTaxRegistrations.isPrimary, type: 'boolean' },
  };

  // Search runs ILIKE, which Postgres enums (registration type, scheme) don't support — so it only covers text columns
  private static readonly REGISTRATION_SEARCH_FIELD_MAP: FieldMap = {
    registrationNumber: PartiesDomainService.REGISTRATION_FIELD_MAP.registrationNumber,
    countryCode: PartiesDomainService.REGISTRATION_FIELD_MAP.countryCode,
  };

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: PartiesDomainRepository,
    private readonly registrationsRepository: PartyTaxRegistrationsDomainRepository,
    private readonly communicationsService: PartyCommunicationsDomainService,
    private readonly socialProfilesService: PartySocialProfilesDomainService,
  ) {}

  // Creates a COMPANY party and returns it as a CompanyDto
  async createCompany(data: CreatePartyInput): Promise<CreateResponseDto<CompanyDto>> {
    const { party, email, phone, website } = await this.createParty(data);
    return {
      success: true,
      message: `${party.displayName} created successfully.`,
      data: CompanyDto.from(party, { email, phone, website }),
    };
  }

  // Creates a PERSON party and returns it as a PersonDto
  async createPerson(data: CreatePartyInput): Promise<CreateResponseDto<PersonDto>> {
    const { party, email, phone } = await this.createParty(data);
    return {
      success: true,
      message: `${party.displayName} created successfully.`,
      data: PersonDto.from(party, { email, phone }),
    };
  }

  // Creates the party mirroring a legal entity, or brings its legal name and country, and its trade name when given, in
  // line with the legal entity's
  async ensureLegalEntityParty(data: EnsureLegalEntityPartyDto): Promise<EnsuredLegalEntityParty> {
    const existing = await this.repository.findByLegalEntityId(data.legalEntityId);
    if (!existing) {
      if (data.tradeName === undefined) {
        throw new BadRequestException({
          label: 'Trade Name Required',
          detail: `Legal entity ${data.legalEntityId} needs its trade name before its party can be created.`,
          errors: [{ field: 'tradeName', message: 'Trade name is required' }],
        });
      }
      const party = await this.repository.create({
        partyType: PartyTypeValues.COMPANY,
        displayName: data.tradeName,
        legalName: data.name,
        countryCode: data.countryCode,
        legalEntityId: data.legalEntityId,
        fiscalYearStartMonth: data.fiscalYearStartMonth,
      });
      this.logger.log(`Created the party of legal entity ${data.legalEntityId}: ${party.id}`);
      return { partyId: party.id, outcome: LegalEntityPartyOutcomeValues.CREATED };
    }
    const tradeNameKept = data.tradeName === undefined || existing.displayName === data.tradeName;
    const kept =
      existing.legalName === data.name &&
      existing.countryCode === data.countryCode &&
      existing.fiscalYearStartMonth === data.fiscalYearStartMonth;
    if (kept && tradeNameKept) {
      return { partyId: existing.id, outcome: LegalEntityPartyOutcomeValues.UNCHANGED };
    }
    await this.repository.update(existing.id, {
      legalName: data.name,
      countryCode: data.countryCode,
      fiscalYearStartMonth: data.fiscalYearStartMonth,
      ...(data.tradeName !== undefined && { displayName: data.tradeName }),
    });
    this.logger.log(`Updated the party of legal entity ${data.legalEntityId} to "${data.name}" (${data.countryCode})`);
    return { partyId: existing.id, outcome: LegalEntityPartyOutcomeValues.UPDATED };
  }

  // Creates a tax registration for a party in a country and, optionally, one of its jurisdictions; a number whose format
  // names its region is placed in that region's jurisdiction
  async createRegistration(
    partyId: string,
    data: CreatePartyRegistrationDto,
  ): Promise<CreateResponseDto<PartyTaxRegistrationDto>> {
    const { entity, jurisdiction } = await this.addRegistration(partyId, data);
    return {
      success: true,
      message: 'Tax registration created successfully.',
      data: PartyTaxRegistrationDto.from(entity, jurisdiction?.name ?? null),
    };
  }

  // Creates a registration on a legal entity's party, returned in the organization structure's shape
  async createLegalEntityRegistration(
    partyId: string,
    legalEntityId: string,
    data: CreatePartyRegistrationDto,
  ): Promise<CreateResponseDto<LegalEntityTaxRegistrationDto>> {
    const { entity, jurisdiction } = await this.addRegistration(partyId, data);
    if (entity.isPrimary) await this.registrationsRepository.clearPrimary(partyId, entity.id);
    return {
      success: true,
      message: `"${entity.registrationNumber}" added.`,
      data: LegalEntityTaxRegistrationDto.from({
        ...entity,
        legalEntityId,
        jurisdictionName: jurisdiction?.name ?? null,
        jurisdictionCode: jurisdiction?.code ?? null,
      }),
    };
  }

  // Updates a party's editable fields, upserting its primary EMAIL/PHONE communications
  async update(id: string, data: UpdatePartyInput): Promise<SuccessResponseDto> {
    const existing = await this.requireById(id);
    this.assertNotRenamingLegalEntity(existing, data);

    const { email, phone, website, ...rest } = data;
    const payload: Partial<Party> = { ...rest };

    if (data.displayName === undefined && (data.firstName !== undefined || data.lastName !== undefined)) {
      const firstName = data.firstName !== undefined ? data.firstName : existing.firstName;
      const lastName = data.lastName !== undefined ? data.lastName : existing.lastName;
      const composed = [firstName, lastName].filter(Boolean).join(' ').trim();
      if (composed) payload.displayName = composed;
    }

    await this.database.runInTransaction(async () => {
      if (Object.keys(payload).length > 0) await this.repository.update(id, payload);
      if (email !== undefined) {
        await this.communicationsService.upsertPrimary(id, PartyCommunicationChannelValues.EMAIL, email);
      }
      if (phone !== undefined) {
        await this.communicationsService.upsertPrimary(id, PartyCommunicationChannelValues.PHONE, phone);
      }
      if (website !== undefined) {
        await this.socialProfilesService.upsertWebsite(id, website);
      }
    });

    this.logger.log(`Updated party: ${existing.displayName} (${id})`);
    return { success: true, message: `${data.displayName ?? existing.displayName} updated successfully.` };
  }

  // Updates a party tax registration, checking its resulting country, jurisdiction and number as a whole
  async updateRegistration(
    id: string,
    data: Omit<UpdateCompanyRegistrationDto, 'id'>,
    usedBySites: boolean,
  ): Promise<SuccessResponseDto> {
    const existing = await this.registrationsRepository.findById(id);
    if (!existing) throw new NotFoundException('Tax registration not found.');

    const nextPrimary = data.isPrimary ?? existing.isPrimary;
    if (nextPrimary && !existing.isActive) {
      throw new ConflictException({
        label: 'Primary In Use',
        detail:
          'The primary registration must stay active. Set another registration as primary before retiring this one.',
      });
    }

    const registration = {
      partyId: existing.partyId,
      countryCode: data.countryCode ?? existing.countryCode,
      jurisdictionId: data.jurisdictionId === undefined ? existing.jurisdictionId : data.jurisdictionId,
      registrationNumber: data.registrationNumber ?? existing.registrationNumber,
      registrationType: data.registrationType ?? existing.registrationType,
    };
    const checked = checkRegistrationNumber(
      registration.countryCode,
      registration.registrationType,
      registration.registrationNumber,
    );
    const jurisdiction = await this.placeRegistration(registration, checked);
    const placed = {
      ...registration,
      registrationNumber: checked.registrationNumber,
      jurisdictionId: jurisdiction?.id ?? null,
    };
    await this.registrationsRepository.assertNoConflicts(placed, jurisdiction, id);
    await this.assertRegistrationMovable(id, existing, placed, usedBySites);

    await this.registrationsRepository.update(id, {
      ...data,
      registrationNumber: placed.registrationNumber,
      jurisdictionId: placed.jurisdictionId,
    });

    this.logger.log(`Updated tax registration: ${id}`);
    return { success: true, message: 'Tax registration updated successfully.' };
  }

  // Activates or retires a tax registration; only active ones can be picked for a supplier's site enrollment, and the
  // primary registration must stay active
  async setRegistrationActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.registrationsRepository.findById(id);
    if (!existing) throw new NotFoundException('Tax registration not found.');
    if (!isActive && existing.isPrimary) {
      throw new ConflictException({
        label: 'Primary In Use',
        detail:
          'The primary registration must stay active. Set another registration as primary before retiring this one.',
      });
    }
    await this.registrationsRepository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} tax registration: ${id}`);
    return {
      success: true,
      message: isActive ? 'Tax registration activated.' : 'Tax registration deactivated.',
    };
  }

  // Leaves the given registration the party's only primary one
  async clearOtherPrimaryRegistrations(partyId: string, keepId: string): Promise<void> {
    await this.registrationsRepository.clearPrimary(partyId, keepId);
  }

  // Returns a party by ID as stored, or undefined when there is none
  findById(id: string): Promise<Party | undefined> {
    return this.repository.findById(id);
  }

  // Returns a company by ID with its primary address and main-line contact; a supplier reference blocks deletion
  async findCompanyById(id: string): Promise<CompanyDto> {
    const details = await this.repository.findByIdWithDetails(id);
    if (!details) throw new NotFoundException('Company not found.');
    const canDelete = !details.referencedBySupplier && !details.party.legalEntityId;
    return CompanyDto.from(
      details.party,
      { email: details.email, phone: details.phone, website: details.website },
      details.primaryAddress,
      canDelete,
    );
  }

  // Returns a person by ID with their primary address and main-line contact; supplier/company links block deletion
  async findPersonById(id: string): Promise<PersonDto> {
    const details = await this.repository.findByIdWithDetails(id);
    if (!details) throw new NotFoundException('Person not found.');
    const canDelete = !details.referencedBySupplier && !details.linkedToCompanies;
    return PersonDto.from(
      details.party,
      { email: details.email, phone: details.phone },
      details.primaryAddress,
      canDelete,
    );
  }

  // Returns a legal entity party's registration, limited to one legal entity when the caller names it
  async findLegalEntityRegistrationById(id: string, legalEntityId: string): Promise<LegalEntityTaxRegistrationDto> {
    const row = await this.registrationsRepository.findLegalEntityRegistrationById(id);
    if (!row || row.legalEntityId !== legalEntityId) {
      throw new NotFoundException('Tax registration not found.');
    }
    return LegalEntityTaxRegistrationDto.from(row);
  }

  // Returns paginated COMPANY parties with their main lines for the companies data table
  async findCompaniesForTable(state: TableState): Promise<{ result: CompanyDto[]; count: number }> {
    const fieldMap = PartiesDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        eq(parties.partyType, PartyTypeValues.COMPANY),
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(parties.createdAt)],
      limit,
      offset,
    });
    return {
      result: result.map((row) =>
        CompanyDto.from(row, { email: row.email, phone: row.phone }, null, row.legalEntityId === null),
      ),
      count,
    };
  }

  // Returns paginated PERSON parties with their main lines for the people data table
  async findPeopleForTable(state: TableState): Promise<{ result: PersonDto[]; count: number }> {
    const fieldMap = PartiesDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        eq(parties.partyType, PartyTypeValues.PERSON),
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(parties.createdAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => PersonDto.from(row, { email: row.email, phone: row.phone })), count };
  }

  // Returns paginated tax registrations of a party for the data table
  async findRegistrationsForTable(
    partyId: string,
    state: TableState,
  ): Promise<{ result: PartyTaxRegistrationDto[]; count: number }> {
    const fieldMap = PartiesDomainService.REGISTRATION_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.registrationsRepository.findForTable({
      where: and(
        eq(partyTaxRegistrations.partyId, partyId),
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, PartiesDomainService.REGISTRATION_SEARCH_FIELD_MAP),
      ),
      orderBy:
        orderBy.length > 0 ? orderBy : [desc(partyTaxRegistrations.isPrimary), asc(partyTaxRegistrations.createdAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => PartyTaxRegistrationDto.from(row, row.jurisdictionName)), count };
  }

  // Returns a page of one legal entity's registrations, for the organization structure
  async findLegalEntityRegistrationsForTable(
    legalEntityId: string,
    page: TablePageRequest,
  ): Promise<{ result: LegalEntityTaxRegistrationDto[]; count: number }> {
    const fieldMap = PartiesDomainService.REGISTRATION_FIELD_MAP;
    const orderBy = FilterProcessor.buildOrderBy(page.sort, fieldMap);
    const { limit = 20, offset = 0 } = page.pagination;
    const { result, count } = await this.registrationsRepository.findLegalEntityRegistrations({
      where: and(
        eq(parties.legalEntityId, legalEntityId),
        FilterProcessor.buildWhere(page.filters, fieldMap),
        FilterProcessor.buildSearch(page.search, PartiesDomainService.REGISTRATION_SEARCH_FIELD_MAP),
      ),
      orderBy:
        orderBy.length > 0
          ? orderBy
          : [asc(partyTaxRegistrations.countryCode), asc(partyTaxRegistrations.registrationNumber)],
      limit,
      offset,
    });
    return { result: result.map(LegalEntityTaxRegistrationDto.from), count };
  }

  // Counts a company's addresses, communications, people, registrations and other tab rows, one per detail-page tab
  async findCompanyCounts(id: string): Promise<CompanyCountsDto> {
    return CompanyCountsDto.from(await this.repository.findCompanyCountsOrThrow(id));
  }

  // Counts a person's addresses, communications, companies, wishlist and other tab rows, one per detail-page tab
  async findPersonCounts(id: string): Promise<PersonCountsDto> {
    return PersonCountsDto.from(await this.repository.findPersonCountsOrThrow(id));
  }

  // Returns the id of the party mirroring a legal entity, which every legal entity gets when it is created
  async requireLegalEntityPartyId(legalEntityId: string): Promise<string> {
    if (!legalEntityId) throw new BadRequestException('A legal entity workspace is required.');
    const party = await this.repository.findByLegalEntityId(legalEntityId);
    if (!party) throw new NotFoundException("This legal entity's business details aren't set up yet.");
    return party.id;
  }

  // The jurisdiction a tax registration is placed in; null for one covering its whole country
  async findRegistrationJurisdictionId(registrationId: string): Promise<string | null> {
    const registration = await this.registrationsRepository.findById(registrationId);
    if (!registration) throw new NotFoundException('Tax registration not found.');
    return registration.jurisdictionId;
  }

  // Where each of the given active tax registrations is placed; one that is switched off or gone is left out
  findRegistrationPlaces(registrationIds: string[]): Promise<TaxRegistrationPlace[]> {
    return this.registrationsRepository.findPlaces(registrationIds);
  }

  // The month a legal entity's fiscal year starts in, which its invoices and credit notes are numbered within
  async findLegalEntityFiscalYearStart(legalEntityId: string): Promise<number> {
    const party = await this.repository.findByLegalEntityId(legalEntityId);
    if (!party || party.fiscalYearStartMonth === null) {
      throw new NotFoundException("This legal entity's business details aren't set up yet.");
    }
    return party.fiscalYearStartMonth;
  }

  // The legal entity's seller details for a site at this address: its registration placed in the site's region before
  // one for its whole country, and its address in that region
  async findLegalEntitySeller(legalEntityId: string, siteAddress: Address): Promise<LegalEntitySeller> {
    const party = await this.repository.findByLegalEntityId(legalEntityId);
    if (!party || party.fiscalYearStartMonth === null) {
      throw new NotFoundException("This legal entity's business details aren't set up yet.");
    }
    const { countryCode, region } = siteAddress;
    const [registration, address] = await Promise.all([
      this.registrationsRepository.findActiveForRegion(party.id, countryCode, region),
      this.repository.findActiveAddressInRegion(party.id, countryCode, region),
    ]);
    return {
      partyId: party.id,
      fiscalYearStartMonth: party.fiscalYearStartMonth,
      registrationId: registration ? registration.id : null,
      address: address ? address.address : null,
    };
  }

  // Refuses a detail row of another party, as a 404 so it reads the same as a missing one
  async assertOwnsDetail(partyId: string, detail: PartyDetail, detailId: string): Promise<void> {
    if (!(await this.repository.ownsDetail(partyId, detail, detailId))) {
      throw new NotFoundException(`${DETAIL_NAMES[detail]} not found.`);
    }
  }

  // Lists the registrations of one legal entity's party, or of every legal entity's party in the organization
  async listLegalEntityRegistrations(legalEntityId?: string): Promise<LegalEntityTaxRegistrationDto[]> {
    const { result } = await this.registrationsRepository.findLegalEntityRegistrations({
      where: legalEntityId ? eq(parties.legalEntityId, legalEntityId) : isNotNull(parties.legalEntityId),
      orderBy: [asc(partyTaxRegistrations.countryCode), asc(partyTaxRegistrations.registrationNumber)],
      limit: 500,
      offset: 0,
    });
    return result.map(LegalEntityTaxRegistrationDto.from);
  }

  // Lists the trade name of every legal entity's party, for the structure aggregate
  async listLegalEntityTradeNames(): Promise<LegalEntityTradeNameDto[]> {
    const rows = await this.repository.findLegalEntityTradeNames();
    return rows.map(LegalEntityTradeNameDto.from);
  }

  // Returns paginated party options of the given type for select dropdowns
  findForSelect(query: SelectModeQueryOf<typeof PARTY_SELECT_MODES>, partyType: PartyType): Promise<SelectQueryResult> {
    switch (query.mode) {
      case PartySelectModeValues.NOT_SUPPLIER:
        return this.repository.findForNotSupplierSelectOptions(selectPageOptions(query), partyType);
      default:
        return this.repository.findForSelectOptions(selectPageOptions(query), partyType);
    }
  }

  // Returns paginated company options for select dropdowns: every company, those not yet a supplier, or the companies
  // that are the organization's legal entities
  findForCompanySelect(query: SelectModeQueryOf<typeof COMPANY_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case CompanySelectModeValues.LEGAL_ENTITY:
        return this.repository.findForLegalEntitySelectOptions(selectPageOptions(query));
      default:
        return this.findForSelect(query, PartyTypeValues.COMPANY);
    }
  }

  // Returns paginated person options for select dropdowns: every person, those not yet a supplier, a company's contacts,
  // or the people not yet linked to a company
  findPeopleForSelect(query: SelectModeQueryOf<typeof PERSON_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case PersonSelectModeValues.CONTACT_OF:
        return this.repository.findForContactOfSelectOptions(selectPageOptions(query), query.companyId);
      case PersonSelectModeValues.NOT_CONTACT_OF:
        return this.repository.findForNotContactOfSelectOptions(selectPageOptions(query), query.companyId);
      default:
        return this.findForSelect(query, PartyTypeValues.PERSON);
    }
  }

  // Returns paginated active tax registration options of a party for select dropdowns
  findRegistrationsForSelect(query: SelectOptionsQueryDto, partyId: string): Promise<SelectQueryResult> {
    return this.registrationsRepository.findOptionsForSelect(partyId, query);
  }

  // Deletes a party by ID.
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireById(id);
    if (existing.legalEntityId) {
      throw new ConflictException({
        label: 'Your Legal Entity',
        detail: `"${existing.displayName}" is one of your legal entities, so it stays as long as the legal entity does.`,
      });
    }
    if (await this.repository.isReferencedBySupplier(id)) {
      throw new ConflictException({
        label: 'In Use',
        detail: `"${existing.displayName}" is linked to a supplier and cannot be deleted. Remove the supplier record first.`,
      });
    }
    if (existing.partyType === PartyTypeValues.PERSON && (await this.repository.isLinkedToCompany(id))) {
      throw new ConflictException({
        label: 'In Use',
        detail: `"${existing.displayName}" is linked to one or more companies and cannot be deleted. Remove the company links first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted party: ${existing.displayName} (${id})`);
    return { success: true, message: `${existing.displayName} deleted successfully.` };
  }

  // Deletes a party tax registration
  async deleteRegistration(id: string): Promise<SuccessResponseDto> {
    const existing = await this.registrationsRepository.findById(id);
    if (!existing) throw new NotFoundException('Tax registration not found.');
    await this.registrationsRepository.delete(id);
    this.logger.log(`Deleted tax registration: ${id}`);
    return { success: true, message: 'Tax registration deleted successfully.' };
  }

  // Removes the party of a legal entity being removed; refused while a supplier record stands on it
  async deleteLegalEntityParty(legalEntityId: string): Promise<SuccessResponseDto> {
    const party = await this.repository.findByLegalEntityId(legalEntityId);
    if (!party) return { success: true, message: 'The legal entity has no business details to remove.' };
    if (await this.repository.isReferencedBySupplier(party.id)) {
      throw new ConflictException({
        label: 'Legal Entity Is A Supplier',
        detail: `"${party.displayName}" is set up as a supplier. Remove that supplier record before removing the legal entity.`,
      });
    }
    await this.repository.delete(party.id);
    this.logger.log(`Deleted the party of legal entity ${legalEntityId}: ${party.id}`);
    return { success: true, message: `The business details of "${party.displayName}" were removed.` };
  }

  // Refuses to change what a registration is — its number, country, region or type — once a site trades under it or a
  // document names it; a wrong one is retired and a new one added
  private async assertRegistrationMovable(
    id: string,
    existing: PartyTaxRegistration,
    next: PartyRegistrationPlacement,
    usedBySites: boolean,
  ): Promise<void> {
    const changed = [
      next.registrationNumber !== existing.registrationNumber && 'registrationNumber',
      next.countryCode !== existing.countryCode && 'countryCode',
      next.jurisdictionId !== existing.jurisdictionId && 'jurisdictionId',
      next.registrationType !== existing.registrationType && 'registrationType',
    ].filter((field): field is string => field !== false);
    if (changed.length === 0) return;
    if (!usedBySites && !(await this.registrationsRepository.isOnDocuments(id))) return;
    throw new ConflictException({
      label: 'Registration In Use',
      detail: `${existing.registrationNumber} is used by ${usedBySites ? 'a site' : 'documents'}, so its number, country, region and type are fixed. Retire it and add a new registration instead.`,
      errors: changed.map((field) => ({ field, message: 'Fixed once in use' })),
    });
  }

  // Creates a party plus its primary EMAIL/PHONE communications when supplied
  private async createParty(data: CreatePartyInput): Promise<CreatedParty> {
    const displayName = data.displayName || [data.firstName, data.lastName].filter(Boolean).join(' ');
    if (!displayName) {
      throw new ConflictException({
        label: 'Name Required',
        detail: 'A display name (or first/last name) is required.',
      });
    }

    const email = data.email ?? null;
    const phone = data.phone ?? null;
    const website = data.website ?? null;

    const party = await this.database.runInTransaction(async () => {
      const entity = await this.repository.create({
        partyType: data.partyType,
        displayName,
        legalName: data.legalName,
        countryCode: data.countryCode,
        firstName: data.firstName,
        lastName: data.lastName,
      });
      await this.communicationsService.upsertPrimary(entity.id, PartyCommunicationChannelValues.EMAIL, email);
      await this.communicationsService.upsertPrimary(entity.id, PartyCommunicationChannelValues.PHONE, phone);
      await this.socialProfilesService.upsertWebsite(entity.id, website);
      return entity;
    });

    this.logger.log(`Created party: ${party.displayName} (${party.partyType})`);
    return { party, email, phone, website };
  }

  // Checks and stores a party's registration, returning it with the jurisdiction it names
  private async addRegistration(
    partyId: string,
    data: CreatePartyRegistrationDto,
  ): Promise<{ entity: PartyTaxRegistration; jurisdiction: TaxJurisdiction | null }> {
    await this.requireById(partyId);

    const isPrimary = data.isPrimary ?? false;
    const isActive = data.isActive ?? true;
    if (isPrimary && !isActive) {
      throw new ConflictException({
        label: 'Invalid State',
        detail: 'A primary registration must be active — an inactive registration cannot be the primary.',
      });
    }

    const registration = {
      partyId,
      countryCode: data.countryCode,
      jurisdictionId: data.jurisdictionId ?? null,
      registrationNumber: data.registrationNumber,
      registrationType: data.registrationType,
    };
    const checked = checkRegistrationNumber(
      registration.countryCode,
      registration.registrationType,
      registration.registrationNumber,
    );
    const jurisdiction = await this.placeRegistration(registration, checked);
    const placed = {
      ...registration,
      registrationNumber: checked.registrationNumber,
      jurisdictionId: jurisdiction?.id ?? null,
    };
    await this.registrationsRepository.assertNoConflicts(placed, jurisdiction);

    const entity = await this.registrationsRepository.create({
      ...placed,
      scheme: data.scheme,
      isPrimary,
      isActive,
      eInvoicingRequired: data.eInvoicingRequired,
    });

    this.logger.log(`Created tax registration for party ${partyId}`);
    return { entity, jurisdiction };
  }

  // A legal entity's party mirrors its legal name and country, which change only in the organization structure
  private assertNotRenamingLegalEntity(existing: Party, data: UpdatePartyInput): void {
    if (!existing.legalEntityId) return;
    const renamed = data.legalName !== undefined && data.legalName !== existing.legalName;
    const moved = data.countryCode !== undefined && data.countryCode !== existing.countryCode;
    if (!renamed && !moved) return;
    throw new BadRequestException({
      label: 'Set By The Legal Entity',
      detail: `The legal name and country of "${existing.displayName}" come from its legal entity. Change them in the organization structure.`,
      errors: [{ field: renamed ? 'legalName' : 'countryCode', message: 'Set by the legal entity' }],
    });
  }

  // Loads a party by ID, throwing if not found
  // The jurisdiction a registration is placed in, one of its country's. A number that names its region (a GSTIN its
  // state) is placed in the jurisdiction with that region code: filled in when none was picked, refused when another was
  private async placeRegistration(
    registration: PartyRegistrationPlacement,
    checked: CheckedRegistrationNumber,
  ): Promise<TaxJurisdiction | null> {
    const picked = await this.repository.findJurisdictionInCountryOrThrow(
      registration.jurisdictionId,
      registration.countryCode,
    );
    if (checked.regionCode === null) return picked;

    const named = await this.repository.findJurisdictionByRegionCode(registration.countryCode, checked.regionCode);
    if (!named) {
      throw new BadRequestException({
        label: 'Region Not Set Up',
        detail: `This ${checked.formatName} is registered in region ${checked.regionCode}, and no tax jurisdiction in ${registration.countryCode} has that region code. Add the jurisdiction first.`,
        errors: [{ field: 'registrationNumber', message: `No jurisdiction for region ${checked.regionCode}` }],
      });
    }
    if (picked && picked.id !== named.id) {
      throw new BadRequestException({
        label: 'Registered In Another Region',
        detail: `This ${checked.formatName} is registered in ${named.name}, not ${picked.name}. Pick ${named.name}, or leave the jurisdiction empty.`,
        errors: [{ field: 'jurisdictionId', message: `Registered in ${named.name}` }],
      });
    }
    return named;
  }

  private async requireById(id: string, message = 'Party not found.'): Promise<Party> {
    const entity = await this.repository.findById(id);
    if (!entity) throw new NotFoundException(message);
    return entity;
  }
}
