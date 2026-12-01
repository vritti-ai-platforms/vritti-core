import { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import { PartySocialProfilesDomainService } from '@domain/party-social-profiles/services/party-social-profiles.service';
import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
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
  type PartyType,
  PartyTypeValues,
  parties,
  partyTaxRegistrations,
} from '@/db/schema';
import { CompanyDto } from '../dto/entity/company.dto';
import { CompanyCountsDto } from '../dto/entity/company-counts.dto';
import { PartyTaxRegistrationDto } from '../dto/entity/party-tax-registration.dto';
import { PersonDto } from '../dto/entity/person.dto';
import { PersonCountsDto } from '../dto/entity/person-counts.dto';
import type { CreateCompanyRegistrationDto } from '../dto/request/create-company-registration.dto';
import { PARTY_SELECT_MODES, PartySelectModeValues } from '../dto/request/parties-select-query.dto';
import type { UpdateCompanyRegistrationDto } from '../dto/request/update-company-registration.dto';
import { emailComm, PartiesDomainRepository, phoneComm } from '../repositories/parties.repository';
import { PartyTaxRegistrationsDomainRepository } from '../repositories/party-tax-registrations.repository';

export interface CreatePartyInput {
  partyType: PartyType;
  displayName?: string | null;
  email?: string | null;
  phone?: string | null;
  isActive: boolean;
  legalName?: string | null;
  countryCode?: string | null;
  jurisdictionId?: string | null;
  website?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export interface UpdatePartyInput {
  displayName?: string;
  email?: string | null;
  phone?: string | null;
  isActive?: boolean;
  legalName?: string | null;
  countryCode?: string | null;
  jurisdictionId?: string | null;
  website?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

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
    isActive: { column: parties.isActive, type: 'boolean' },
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

  // Creates a tax registration for a party in a country and, optionally, one of its jurisdictions; a GSTIN must name a
  // state
  async createRegistration(
    partyId: string,
    data: Omit<CreateCompanyRegistrationDto, 'companyId'>,
  ): Promise<CreateResponseDto<PartyTaxRegistrationDto>> {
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
    const jurisdiction = await this.repository.findRegistrationJurisdictionOrThrow(registration);
    await this.registrationsRepository.assertNoConflicts(registration, jurisdiction);

    const entity = await this.registrationsRepository.create({
      ...registration,
      scheme: data.scheme,
      isPrimary,
      isActive,
    });

    this.logger.log(`Created tax registration for party ${partyId}`);
    return {
      success: true,
      message: 'Tax registration created successfully.',
      data: PartyTaxRegistrationDto.from(entity, jurisdiction?.name ?? null),
    };
  }

  // Updates a party's editable fields, upserting its primary EMAIL/PHONE communications; a jurisdiction it names must
  // lie in its resulting country
  async update(id: string, data: UpdatePartyInput): Promise<SuccessResponseDto> {
    const existing = await this.requireById(id);
    if (data.countryCode !== undefined || data.jurisdictionId !== undefined) {
      await this.repository.findJurisdictionInCountryOrThrow(
        data.jurisdictionId === undefined ? existing.jurisdictionId : data.jurisdictionId,
        data.countryCode === undefined ? existing.countryCode : data.countryCode,
      );
    }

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
  async updateRegistration(id: string, data: Omit<UpdateCompanyRegistrationDto, 'id'>): Promise<SuccessResponseDto> {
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
    const jurisdiction = await this.repository.findRegistrationJurisdictionOrThrow(registration);
    await this.registrationsRepository.assertNoConflicts(registration, jurisdiction, id);

    await this.registrationsRepository.update(id, data);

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

  // Returns a company by ID with its primary address and main-line contact; a supplier reference blocks deletion
  async findCompanyById(id: string): Promise<CompanyDto> {
    const details = await this.repository.findByIdWithDetails(id);
    if (!details) throw new NotFoundException('Company not found.');
    const canDelete = !details.referencedBySupplier;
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
    return { result: result.map((row) => CompanyDto.from(row, { email: row.email, phone: row.phone })), count };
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

  // Counts a company's addresses, communications, people, registrations and other tab rows, one per detail-page tab
  async findCompanyCounts(id: string): Promise<CompanyCountsDto> {
    return CompanyCountsDto.from(await this.repository.findCompanyCountsOrThrow(id));
  }

  // Counts a person's addresses, communications, companies, wishlist and other tab rows, one per detail-page tab
  async findPersonCounts(id: string): Promise<PersonCountsDto> {
    return PersonCountsDto.from(await this.repository.findPersonCountsOrThrow(id));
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

  // Returns paginated active tax registration options of a party for select dropdowns; salesTaxOnly keeps GSTIN and VAT
  findRegistrationsForSelect(
    query: SelectOptionsQueryDto,
    partyId: string,
    options?: { salesTaxOnly?: boolean },
  ): Promise<SelectQueryResult> {
    return this.registrationsRepository.findOptionsForSelect(partyId, query, options);
  }

  // Deletes a party by ID.
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireById(id);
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

  // Creates a party plus its primary EMAIL/PHONE communications when supplied
  private async createParty(data: CreatePartyInput): Promise<CreatedParty> {
    const displayName = data.displayName || [data.firstName, data.lastName].filter(Boolean).join(' ');
    if (!displayName) {
      throw new ConflictException({
        label: 'Name Required',
        detail: 'A display name (or first/last name) is required.',
      });
    }

    const countryCode = data.countryCode ?? null;
    await this.repository.findJurisdictionInCountryOrThrow(data.jurisdictionId, countryCode);

    const email = data.email ?? null;
    const phone = data.phone ?? null;
    const website = data.website ?? null;

    const party = await this.database.runInTransaction(async () => {
      const entity = await this.repository.create({
        partyType: data.partyType,
        displayName,
        isActive: data.isActive,
        legalName: data.legalName,
        countryCode,
        jurisdictionId: data.jurisdictionId,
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

  // Loads a party by ID, throwing if not found
  private async requireById(id: string, message = 'Party not found.'): Promise<Party> {
    const entity = await this.repository.findById(id);
    if (!entity) throw new NotFoundException(message);
    return entity;
  }
}
