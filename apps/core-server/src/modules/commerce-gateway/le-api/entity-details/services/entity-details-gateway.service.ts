import type { CreateCompanyRegistrationDto } from '@commerce/parties/dto/request/create-company-registration.dto';
import type { UpdateCompanyDto } from '@commerce/parties/dto/request/update-company.dto';
import type { UpdateCompanyRegistrationDto } from '@commerce/parties/dto/request/update-company-registration.dto';
import type { CompanyCountsResponseDto } from '@commerce/parties/dto/response/company-counts-response.dto';
import type { CompanyRegistrationResponseDto } from '@commerce/parties/dto/response/company-registration-response.dto';
import type { CompanyRegistrationTableResponseDto } from '@commerce/parties/dto/response/company-registration-table-response.dto';
import type { CompanyResponseDto } from '@commerce/parties/dto/response/company-response.dto';
import type { AddPartyAddressDto } from '@commerce/party-addresses/dto/request/add-party-address.dto';
import type { UpdatePartyAddressDto } from '@commerce/party-addresses/dto/request/update-party-address.dto';
import type { PartyAddressResponseDto } from '@commerce/party-addresses/dto/response/party-address-response.dto';
import type { PartyAddressTableResponseDto } from '@commerce/party-addresses/dto/response/party-address-table-response.dto';
import type { CreateCompanyBankAccountDto } from '@commerce/party-bank-accounts/dto/request/create-company-bank-account.dto';
import type { UpdateCompanyBankAccountDto } from '@commerce/party-bank-accounts/dto/request/update-company-bank-account.dto';
import type { PartyBankAccountResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-response.dto';
import type { PartyBankAccountRowResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-row-response.dto';
import type { PartyBankAccountTableResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-table-response.dto';
import type { CreateCompanyCommunicationDto } from '@commerce/party-communications/dto/request/create-company-communication.dto';
import type { UpdateCompanyCommunicationDto } from '@commerce/party-communications/dto/request/update-company-communication.dto';
import type { PartyCommunicationResponseDto } from '@commerce/party-communications/dto/response/party-communication-response.dto';
import type { PartyCommunicationTableResponseDto } from '@commerce/party-communications/dto/response/party-communication-table-response.dto';
import type { AddCompanyIdentifierDto } from '@commerce/party-identifiers/dto/request/add-company-identifier.dto';
import type { PartyIdentifierResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-response.dto';
import type { PartyIdentifierTableResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-table-response.dto';
import type { CreateCompanyLicenseDto } from '@commerce/party-licenses/dto/request/create-company-license.dto';
import type { UpdateCompanyLicenseDto } from '@commerce/party-licenses/dto/request/update-company-license.dto';
import type { PartyLicenseResponseDto } from '@commerce/party-licenses/dto/response/party-license-response.dto';
import type { PartyLicenseTableResponseDto } from '@commerce/party-licenses/dto/response/party-license-table-response.dto';
import type { AddCompanyContactDto } from '@commerce/party-relationships/dto/request/add-company-contact.dto';
import type { UpdateCompanyContactDto } from '@commerce/party-relationships/dto/request/update-company-contact.dto';
import type { CompanyContactResponseDto } from '@commerce/party-relationships/dto/response/company-contact-response.dto';
import type { CompanyContactTableResponseDto } from '@commerce/party-relationships/dto/response/company-contact-table-response.dto';
import type { CreateCompanySocialProfileDto } from '@commerce/party-social-profiles/dto/request/create-company-social-profile.dto';
import type { UpdateCompanySocialProfileDto } from '@commerce/party-social-profiles/dto/request/update-company-social-profile.dto';
import type { PartySocialProfileResponseDto } from '@commerce/party-social-profiles/dto/response/party-social-profile-response.dto';
import type { PartySocialProfileTableResponseDto } from '@commerce/party-social-profiles/dto/response/party-social-profile-table-response.dto';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { EntityDetailsResponseDto } from '../dto/response/entity-details-response.dto';

@Injectable()
export class LeEntityDetailsGatewayService {
  private readonly logger = new Logger(LeEntityDetailsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Links a person to the legal entity as a contact
  addContact(dto: AddCompanyContactDto): Promise<CreateResponseDto<CompanyContactResponseDto>> {
    this.logger.log(`le.entityDetails.contacts.add — childPartyId: ${dto.childPartyId}`);
    return this.nats.send('commerce', 'le.entityDetails.contacts.add', dto);
  }

  // Adds a tax registration to the legal entity
  createRegistration(dto: CreateCompanyRegistrationDto): Promise<CreateResponseDto<CompanyRegistrationResponseDto>> {
    this.logger.log(`le.entityDetails.registrations.create — number: ${dto.registrationNumber}`);
    return this.nats.send('commerce', 'le.entityDetails.registrations.create', dto);
  }

  // Adds an identifier to the legal entity
  addIdentifier(dto: AddCompanyIdentifierDto): Promise<CreateResponseDto<PartyIdentifierResponseDto>> {
    this.logger.log(`le.entityDetails.identifiers.add — idType: ${dto.idType}`);
    return this.nats.send('commerce', 'le.entityDetails.identifiers.add', dto);
  }

  // Adds an address to the legal entity
  addAddress(dto: AddPartyAddressDto): Promise<CreateResponseDto<PartyAddressResponseDto>> {
    this.logger.log('le.entityDetails.addresses.add');
    return this.nats.send('commerce', 'le.entityDetails.addresses.add', dto);
  }

  // Adds a license to the legal entity
  createLicense(dto: CreateCompanyLicenseDto): Promise<CreateResponseDto<PartyLicenseResponseDto>> {
    this.logger.log(`le.entityDetails.licenses.create — licenseType: ${dto.licenseType}`);
    return this.nats.send('commerce', 'le.entityDetails.licenses.create', dto);
  }

  // Adds a bank account to the legal entity
  createBankAccount(dto: CreateCompanyBankAccountDto): Promise<CreateResponseDto<PartyBankAccountResponseDto>> {
    this.logger.log(`le.entityDetails.bankAccounts.create — accountName: ${dto.accountName}`);
    return this.nats.send('commerce', 'le.entityDetails.bankAccounts.create', dto);
  }

  // Adds a communication to the legal entity
  createCommunication(dto: CreateCompanyCommunicationDto): Promise<CreateResponseDto<PartyCommunicationResponseDto>> {
    this.logger.log(`le.entityDetails.communications.create — channel: ${dto.channel}`);
    return this.nats.send('commerce', 'le.entityDetails.communications.create', dto);
  }

  // Adds a social profile to the legal entity
  createSocialProfile(dto: CreateCompanySocialProfileDto): Promise<CreateResponseDto<PartySocialProfileResponseDto>> {
    this.logger.log(`le.entityDetails.socialProfiles.create — platform: ${dto.platform}`);
    return this.nats.send('commerce', 'le.entityDetails.socialProfiles.create', dto);
  }

  // Updates the legal entity's business details; its name and country stay with the organization structure
  update(dto: UpdateCompanyDto): Promise<SuccessResponseDto> {
    this.logger.log('le.entityDetails.update');
    return this.nats.send('commerce', 'le.entityDetails.update', dto);
  }

  // Updates a contact of the legal entity
  updateContact(relationshipId: string, dto: UpdateCompanyContactDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.contacts.update — id: ${relationshipId}`);
    return this.nats.send('commerce', 'le.entityDetails.contacts.update', { id: relationshipId, ...dto });
  }

  // Updates a tax registration of the legal entity; whether a site trades under it fixes what it is
  async updateRegistration(registrationId: string, dto: UpdateCompanyRegistrationDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.registrations.update — id: ${registrationId}`);
    const usedBySites = await this.siteService.isRegistrationUsed(registrationId);
    return this.nats.send('commerce', 'le.entityDetails.registrations.update', {
      ...dto,
      id: registrationId,
      usedBySites,
    });
  }

  // Updates an address of the legal entity
  updateAddress(addressId: string, dto: UpdatePartyAddressDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.addresses.update — id: ${addressId}`);
    return this.nats.send('commerce', 'le.entityDetails.addresses.update', { id: addressId, ...dto });
  }

  // Updates a license of the legal entity
  updateLicense(licenseId: string, dto: UpdateCompanyLicenseDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.licenses.update — id: ${licenseId}`);
    return this.nats.send('commerce', 'le.entityDetails.licenses.update', { id: licenseId, ...dto });
  }

  // Updates a bank account of the legal entity
  updateBankAccount(accountId: string, dto: UpdateCompanyBankAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.bankAccounts.update — id: ${accountId}`);
    return this.nats.send('commerce', 'le.entityDetails.bankAccounts.update', { id: accountId, ...dto });
  }

  // Updates a communication of the legal entity
  updateCommunication(communicationId: string, dto: UpdateCompanyCommunicationDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.communications.update — id: ${communicationId}`);
    return this.nats.send('commerce', 'le.entityDetails.communications.update', { id: communicationId, ...dto });
  }

  // Updates a social profile of the legal entity
  updateSocialProfile(profileId: string, dto: UpdateCompanySocialProfileDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.socialProfiles.update — id: ${profileId}`);
    return this.nats.send('commerce', 'le.entityDetails.socialProfiles.update', { id: profileId, ...dto });
  }

  // Activates or retires a bank account of the legal entity
  setBankAccountActive(accountId: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.bankAccounts.setActive — id: ${accountId}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'le.entityDetails.bankAccounts.setActive', { id: accountId, isActive });
  }

  // Activates or retires a tax registration of the legal entity; one a site trades under stays active
  async setRegistrationActive(registrationId: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.registrations.setActive — id: ${registrationId}, isActive: ${isActive}`);
    if (!isActive) await this.siteService.assertRegistrationUnused(registrationId);
    return this.nats.send('commerce', 'le.entityDetails.registrations.setActive', { id: registrationId, isActive });
  }

  // Returns the legal entity's business-partner record with its name, code, country and currency from the structure
  async find(legalEntityId: string | undefined): Promise<EntityDetailsResponseDto> {
    if (!legalEntityId) throw new BadRequestException('A legal entity context is required.');
    this.logger.log(`le.entityDetails.find — legalEntityId: ${legalEntityId}`);
    const [legalEntity, party] = await Promise.all([
      this.legalEntityService.findById(legalEntityId),
      this.nats.send<CompanyResponseDto>('commerce', 'le.entityDetails.find', {}),
    ]);
    return {
      ...party,
      legalEntityId: legalEntity.id,
      name: legalEntity.name,
      code: legalEntity.code,
      countryCode: legalEntity.country,
      currencyCode: legalEntity.currencyCode,
    };
  }

  // Returns the legal entity's contacts for the data table
  async listContacts(userId: string): Promise<CompanyContactTableResponseDto> {
    this.logger.log('le.entityDetails.contacts.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-contacts',
    );
    const { result, count } = await this.nats.send<{ result: CompanyContactResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.contacts.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's tax registrations for the data table
  async listRegistrations(userId: string): Promise<CompanyRegistrationTableResponseDto> {
    this.logger.log('le.entityDetails.registrations.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-registrations',
    );
    const { result, count } = await this.nats.send<{ result: CompanyRegistrationResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.registrations.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's identifiers for the data table
  async listIdentifiers(userId: string): Promise<PartyIdentifierTableResponseDto> {
    this.logger.log('le.entityDetails.identifiers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-identifiers',
    );
    const { result, count } = await this.nats.send<{ result: PartyIdentifierResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.identifiers.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's addresses for the data table
  async listAddresses(userId: string): Promise<PartyAddressTableResponseDto> {
    this.logger.log('le.entityDetails.addresses.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-addresses',
    );
    const { result, count } = await this.nats.send<{ result: PartyAddressResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.addresses.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's licenses for the data table
  async listLicenses(userId: string): Promise<PartyLicenseTableResponseDto> {
    this.logger.log('le.entityDetails.licenses.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-licenses',
    );
    const { result, count } = await this.nats.send<{ result: PartyLicenseResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.licenses.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's bank accounts for the data table
  async listBankAccounts(userId: string): Promise<PartyBankAccountTableResponseDto> {
    this.logger.log('le.entityDetails.bankAccounts.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-bank-accounts',
    );
    const { result, count } = await this.nats.send<{ result: PartyBankAccountRowResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.bankAccounts.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's communications for the data table
  async listCommunications(userId: string): Promise<PartyCommunicationTableResponseDto> {
    this.logger.log('le.entityDetails.communications.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-communications',
    );
    const { result, count } = await this.nats.send<{ result: PartyCommunicationResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.communications.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the legal entity's social profiles for the data table
  async listSocialProfiles(userId: string): Promise<PartySocialProfileTableResponseDto> {
    this.logger.log('le.entityDetails.socialProfiles.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-entity-details-social-profiles',
    );
    const { result, count } = await this.nats.send<{ result: PartySocialProfileResponseDto[]; count: number }>(
      'commerce',
      'le.entityDetails.socialProfiles.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Counts the rows each tab of Entity Details lists
  findCounts(): Promise<CompanyCountsResponseDto> {
    this.logger.log('le.entityDetails.findCounts');
    return this.nats.send('commerce', 'le.entityDetails.findCounts', {});
  }

  // Removes a contact of the legal entity
  removeContact(relationshipId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.contacts.remove — id: ${relationshipId}`);
    return this.nats.send('commerce', 'le.entityDetails.contacts.remove', { id: relationshipId });
  }

  // Removes a tax registration of the legal entity no site trades under
  async deleteRegistration(registrationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.registrations.delete — id: ${registrationId}`);
    await this.siteService.assertRegistrationUnused(registrationId);
    return this.nats.send('commerce', 'le.entityDetails.registrations.delete', { id: registrationId });
  }

  // Removes an identifier of the legal entity
  removeIdentifier(identifierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.identifiers.remove — id: ${identifierId}`);
    return this.nats.send('commerce', 'le.entityDetails.identifiers.remove', { id: identifierId });
  }

  // Removes an address of the legal entity
  removeAddress(addressId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.addresses.remove — id: ${addressId}`);
    return this.nats.send('commerce', 'le.entityDetails.addresses.remove', { id: addressId });
  }

  // Removes a license of the legal entity
  deleteLicense(licenseId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.licenses.delete — id: ${licenseId}`);
    return this.nats.send('commerce', 'le.entityDetails.licenses.delete', { id: licenseId });
  }

  // Removes a bank account of the legal entity, refused while a payout uses it
  deleteBankAccount(accountId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.bankAccounts.delete — id: ${accountId}`);
    return this.nats.send('commerce', 'le.entityDetails.bankAccounts.delete', { id: accountId });
  }

  // Removes a communication of the legal entity
  deleteCommunication(communicationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.communications.delete — id: ${communicationId}`);
    return this.nats.send('commerce', 'le.entityDetails.communications.delete', { id: communicationId });
  }

  // Removes a social profile of the legal entity
  deleteSocialProfile(profileId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.entityDetails.socialProfiles.delete — id: ${profileId}`);
    return this.nats.send('commerce', 'le.entityDetails.socialProfiles.delete', { id: profileId });
  }
}
