import { CreateCompanyDto } from '@commerce/parties/dto/request/create-company.dto';
import { CreateCompanyRegistrationDto } from '@commerce/parties/dto/request/create-company-registration.dto';
import { SetRegistrationActiveDto } from '@commerce/parties/dto/request/set-registration-active.dto';
import { UpdateCompanyDto } from '@commerce/parties/dto/request/update-company.dto';
import { UpdateCompanyRegistrationDto } from '@commerce/parties/dto/request/update-company-registration.dto';
import type { CompanyCountsResponseDto } from '@commerce/parties/dto/response/company-counts-response.dto';
import type { CompanyRegistrationResponseDto } from '@commerce/parties/dto/response/company-registration-response.dto';
import type { CompanyRegistrationTableResponseDto } from '@commerce/parties/dto/response/company-registration-table-response.dto';
import type { CompanyResponseDto } from '@commerce/parties/dto/response/company-response.dto';
import type { CompanyTableResponseDto } from '@commerce/parties/dto/response/company-table-response.dto';
import { AddPartyAddressDto } from '@commerce/party-addresses/dto/request/add-party-address.dto';
import { UpdatePartyAddressDto } from '@commerce/party-addresses/dto/request/update-party-address.dto';
import type { PartyAddressResponseDto } from '@commerce/party-addresses/dto/response/party-address-response.dto';
import type { PartyAddressTableResponseDto } from '@commerce/party-addresses/dto/response/party-address-table-response.dto';
import { CreateCompanyBankAccountDto } from '@commerce/party-bank-accounts/dto/request/create-company-bank-account.dto';
import { SetBankAccountActiveDto } from '@commerce/party-bank-accounts/dto/request/set-bank-account-active.dto';
import { UpdateCompanyBankAccountDto } from '@commerce/party-bank-accounts/dto/request/update-company-bank-account.dto';
import type { PartyBankAccountResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-response.dto';
import type { PartyBankAccountTableResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-table-response.dto';
import { CreateCompanyCommunicationDto } from '@commerce/party-communications/dto/request/create-company-communication.dto';
import { UpdateCompanyCommunicationDto } from '@commerce/party-communications/dto/request/update-company-communication.dto';
import type { PartyCommunicationResponseDto } from '@commerce/party-communications/dto/response/party-communication-response.dto';
import type { PartyCommunicationTableResponseDto } from '@commerce/party-communications/dto/response/party-communication-table-response.dto';
import { AddCompanyIdentifierDto } from '@commerce/party-identifiers/dto/request/add-company-identifier.dto';
import type { PartyIdentifierResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-response.dto';
import type { PartyIdentifierTableResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-table-response.dto';
import { CreateCompanyLicenseDto } from '@commerce/party-licenses/dto/request/create-company-license.dto';
import { UpdateCompanyLicenseDto } from '@commerce/party-licenses/dto/request/update-company-license.dto';
import type { PartyLicenseResponseDto } from '@commerce/party-licenses/dto/response/party-license-response.dto';
import type { PartyLicenseTableResponseDto } from '@commerce/party-licenses/dto/response/party-license-table-response.dto';
import { AddCompanyContactDto } from '@commerce/party-relationships/dto/request/add-company-contact.dto';
import { UpdateCompanyContactDto } from '@commerce/party-relationships/dto/request/update-company-contact.dto';
import type { CompanyContactResponseDto } from '@commerce/party-relationships/dto/response/company-contact-response.dto';
import type { CompanyContactTableResponseDto } from '@commerce/party-relationships/dto/response/company-contact-table-response.dto';
import { CreateCompanySocialProfileDto } from '@commerce/party-social-profiles/dto/request/create-company-social-profile.dto';
import { UpdateCompanySocialProfileDto } from '@commerce/party-social-profiles/dto/request/update-company-social-profile.dto';
import type { PartySocialProfileResponseDto } from '@commerce/party-social-profiles/dto/response/party-social-profile-response.dto';
import type { PartySocialProfileTableResponseDto } from '@commerce/party-social-profiles/dto/response/party-social-profile-table-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_COMPANIES } from '@vritti/commerce-permissions/companies';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { ApiFindCompanyCounts } from './docs/companies-gateway.docs';
import { CompaniesGatewayService } from './services/companies-gateway.service';

@ApiTags('Commerce - Companies')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_COMPANIES.featureCode)
@Controller('org/companies')
export class CompaniesGatewayController {
  private readonly logger = new Logger(CompaniesGatewayController.name);

  constructor(private readonly service: CompaniesGatewayService) {}

  // Creates a new company
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.add)
  create(@Body() dto: CreateCompanyDto): Promise<CreateResponseDto<CompanyResponseDto>> {
    this.logger.log('POST /commerce-api/org/companies');
    return this.service.create(dto);
  }

  // Links a person to a company as a contact
  @Post(':id/contacts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.contacts.add)
  addContact(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddCompanyContactDto,
  ): Promise<CreateResponseDto<CompanyContactResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/contacts`);
    return this.service.addContact(id, dto);
  }

  // Creates a tax registration for a company
  @Post(':id/registrations')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.taxRegistrations.add)
  createRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCompanyRegistrationDto,
  ): Promise<CreateResponseDto<CompanyRegistrationResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/registrations`);
    return this.service.createRegistration(id, dto);
  }

  // Adds an identifier to a company
  @Post(':id/identifiers')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.identifiers.add)
  addIdentifier(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddCompanyIdentifierDto,
  ): Promise<CreateResponseDto<PartyIdentifierResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/identifiers`);
    return this.service.addIdentifier(id, dto);
  }

  // Adds an address to a company
  @Post(':id/addresses')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.addresses.add)
  addAddress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddPartyAddressDto,
  ): Promise<CreateResponseDto<PartyAddressResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/addresses`);
    return this.service.addAddress(id, dto);
  }

  // Creates a license for a company
  @Post(':id/licenses')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.licenses.add)
  createLicense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCompanyLicenseDto,
  ): Promise<CreateResponseDto<PartyLicenseResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/licenses`);
    return this.service.createLicense(id, dto);
  }

  // Creates a bank account for a company
  @Post(':id/bank-accounts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.bankAccounts.add)
  createBankAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCompanyBankAccountDto,
  ): Promise<CreateResponseDto<PartyBankAccountResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/bank-accounts`);
    return this.service.createBankAccount(id, dto);
  }

  // Creates a communication for a company
  @Post(':id/communications')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.communications.add)
  createCommunication(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCompanyCommunicationDto,
  ): Promise<CreateResponseDto<PartyCommunicationResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/communications`);
    return this.service.createCommunication(id, dto);
  }

  // Creates a social profile for a company
  @Post(':id/social-profiles')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_COMPANIES.socialProfiles.add)
  createSocialProfile(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCompanySocialProfileDto,
  ): Promise<CreateResponseDto<PartySocialProfileResponseDto>> {
    this.logger.log(`POST /commerce-api/org/companies/${id}/social-profiles`);
    return this.service.createSocialProfile(id, dto);
  }

  // Updates a company by ID
  @Patch(':id')
  @RequirePermission(ORG_COMPANIES.edit)
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateCompanyDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}`);
    return this.service.update(id, dto);
  }

  // Updates a company contact
  @Patch(':id/contacts/:relationshipId')
  @RequirePermission(ORG_COMPANIES.contacts.edit)
  updateContact(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('relationshipId', new ParseUUIDPipe()) relationshipId: string,
    @Body() dto: UpdateCompanyContactDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/contacts/${relationshipId}`);
    return this.service.updateContact(relationshipId, dto);
  }

  // Updates a company tax registration
  @Patch(':id/registrations/:regId')
  @RequirePermission(ORG_COMPANIES.taxRegistrations.edit)
  updateRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('regId', new ParseUUIDPipe()) regId: string,
    @Body() dto: UpdateCompanyRegistrationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/registrations/${regId}`);
    return this.service.updateRegistration(regId, dto);
  }

  // Updates an address of a company
  @Patch(':id/addresses/:addressId')
  @RequirePermission(ORG_COMPANIES.addresses.edit)
  updateAddress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
    @Body() dto: UpdatePartyAddressDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/addresses/${addressId}`);
    return this.service.updateAddress(addressId, dto);
  }

  // Updates a company license
  @Patch(':id/licenses/:licenseId')
  @RequirePermission(ORG_COMPANIES.licenses.edit)
  updateLicense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('licenseId', new ParseUUIDPipe()) licenseId: string,
    @Body() dto: UpdateCompanyLicenseDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/licenses/${licenseId}`);
    return this.service.updateLicense(licenseId, dto);
  }

  // Updates a company bank account
  @Patch(':id/bank-accounts/:accountId')
  @RequirePermission(ORG_COMPANIES.bankAccounts.edit)
  updateBankAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: UpdateCompanyBankAccountDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/bank-accounts/${accountId}`);
    return this.service.updateBankAccount(accountId, dto);
  }

  // Updates a company communication
  @Patch(':id/communications/:communicationId')
  @RequirePermission(ORG_COMPANIES.communications.edit)
  updateCommunication(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('communicationId', new ParseUUIDPipe()) communicationId: string,
    @Body() dto: UpdateCompanyCommunicationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/communications/${communicationId}`);
    return this.service.updateCommunication(communicationId, dto);
  }

  // Updates a company social profile
  @Patch(':id/social-profiles/:profileId')
  @RequirePermission(ORG_COMPANIES.socialProfiles.edit)
  updateSocialProfile(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() dto: UpdateCompanySocialProfileDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/social-profiles/${profileId}`);
    return this.service.updateSocialProfile(profileId, dto);
  }

  // Activates or retires a company bank account
  @Patch(':id/bank-accounts/:accountId/active')
  @RequirePermission(ORG_COMPANIES.bankAccounts.toggle)
  setBankAccountActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: SetBankAccountActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/bank-accounts/${accountId}/active`);
    return this.service.setBankAccountActive(accountId, dto.isActive);
  }

  // Activates or retires a company tax registration
  @Patch(':id/registrations/:regId/active')
  @RequirePermission(ORG_COMPANIES.taxRegistrations.toggle)
  setRegistrationActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('regId', new ParseUUIDPipe()) regId: string,
    @Body() dto: SetRegistrationActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/companies/${id}/registrations/${regId}/active`);
    return this.service.setRegistrationActive(regId, dto.isActive);
  }

  // Returns a company by ID
  @Get(':id')
  @RequirePermission(ORG_COMPANIES.view)
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<CompanyResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated companies for the data table
  @Get('table')
  @RequirePermission(ORG_COMPANIES.view)
  getTable(@UserId() userId: string): Promise<CompanyTableResponseDto> {
    this.logger.log('GET /commerce-api/org/companies/table');
    return this.service.findForTable(userId);
  }

  // Returns a company's contacts for the data table
  @Get(':id/contacts/table')
  @RequirePermission(ORG_COMPANIES.contacts.view)
  listContacts(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<CompanyContactTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/contacts/table`);
    return this.service.listContacts(id, userId);
  }

  // Returns the tax registrations of a company for the data table
  @Get(':id/registrations/table')
  @RequirePermission(ORG_COMPANIES.taxRegistrations.view)
  listRegistrations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<CompanyRegistrationTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/registrations/table`);
    return this.service.listRegistrations(id, userId);
  }

  // Returns the identifiers of a company for the data table
  @Get(':id/identifiers/table')
  @RequirePermission(ORG_COMPANIES.identifiers.view)
  listIdentifiers(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyIdentifierTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/identifiers/table`);
    return this.service.listIdentifiers(id, userId);
  }

  // Returns the addresses of a company for the data table
  @Get(':id/addresses/table')
  @RequirePermission(ORG_COMPANIES.addresses.view)
  listAddresses(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyAddressTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/addresses/table`);
    return this.service.listAddresses(id, userId);
  }

  // Returns the licenses of a company for the data table
  @Get(':id/licenses/table')
  @RequirePermission(ORG_COMPANIES.licenses.view)
  listLicenses(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyLicenseTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/licenses/table`);
    return this.service.listLicenses(id, userId);
  }

  // Returns the bank accounts of a company for the data table
  @Get(':id/bank-accounts/table')
  @RequirePermission(ORG_COMPANIES.bankAccounts.view)
  listBankAccounts(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyBankAccountTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/bank-accounts/table`);
    return this.service.listBankAccounts(id, userId);
  }

  // Returns the communications of a company for the data table
  @Get(':id/communications/table')
  @RequirePermission(ORG_COMPANIES.communications.view)
  listCommunications(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyCommunicationTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/communications/table`);
    return this.service.listCommunications(id, userId);
  }

  // Returns the social profiles of a company for the data table
  @Get(':id/social-profiles/table')
  @RequirePermission(ORG_COMPANIES.socialProfiles.view)
  listSocialProfiles(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartySocialProfileTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/social-profiles/table`);
    return this.service.listSocialProfiles(id, userId);
  }

  // Counts the rows each tab of a company's detail page lists
  @Get(':id/counts')
  @RequirePermission(ORG_COMPANIES.view)
  @ApiFindCompanyCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<CompanyCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/companies/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Deletes a company by ID
  @Delete(':id')
  @RequirePermission(ORG_COMPANIES.delete)
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}`);
    return this.service.delete(id);
  }

  // Removes a company contact
  @Delete(':id/contacts/:relationshipId')
  @RequirePermission(ORG_COMPANIES.contacts.delete)
  removeContact(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('relationshipId', new ParseUUIDPipe()) relationshipId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/contacts/${relationshipId}`);
    return this.service.removeContact(relationshipId);
  }

  // Deletes a company tax registration
  @Delete(':id/registrations/:regId')
  @RequirePermission(ORG_COMPANIES.taxRegistrations.delete)
  deleteRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('regId', new ParseUUIDPipe()) regId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/registrations/${regId}`);
    return this.service.deleteRegistration(regId);
  }

  // Removes an identifier from a company
  @Delete(':id/identifiers/:identifierId')
  @RequirePermission(ORG_COMPANIES.identifiers.delete)
  removeIdentifier(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('identifierId', new ParseUUIDPipe()) identifierId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/identifiers/${identifierId}`);
    return this.service.removeIdentifier(identifierId);
  }

  // Removes an address from a company
  @Delete(':id/addresses/:addressId')
  @RequirePermission(ORG_COMPANIES.addresses.delete)
  removeAddress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/addresses/${addressId}`);
    return this.service.removeAddress(addressId);
  }

  // Deletes a company license
  @Delete(':id/licenses/:licenseId')
  @RequirePermission(ORG_COMPANIES.licenses.delete)
  deleteLicense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('licenseId', new ParseUUIDPipe()) licenseId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/licenses/${licenseId}`);
    return this.service.deleteLicense(licenseId);
  }

  // Deletes a company bank account
  @Delete(':id/bank-accounts/:accountId')
  @RequirePermission(ORG_COMPANIES.bankAccounts.delete)
  deleteBankAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/bank-accounts/${accountId}`);
    return this.service.deleteBankAccount(accountId);
  }

  // Deletes a company communication
  @Delete(':id/communications/:communicationId')
  @RequirePermission(ORG_COMPANIES.communications.delete)
  deleteCommunication(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('communicationId', new ParseUUIDPipe()) communicationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/communications/${communicationId}`);
    return this.service.deleteCommunication(communicationId);
  }

  // Deletes a company social profile
  @Delete(':id/social-profiles/:profileId')
  @RequirePermission(ORG_COMPANIES.socialProfiles.delete)
  deleteSocialProfile(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/companies/${id}/social-profiles/${profileId}`);
    return this.service.deleteSocialProfile(profileId);
  }
}
