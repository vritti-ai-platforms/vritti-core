import { CreateCompanyRegistrationDto } from '@commerce/parties/dto/request/create-company-registration.dto';
import { SetRegistrationActiveDto } from '@commerce/parties/dto/request/set-registration-active.dto';
import { UpdateCompanyDto } from '@commerce/parties/dto/request/update-company.dto';
import { UpdateCompanyRegistrationDto } from '@commerce/parties/dto/request/update-company-registration.dto';
import type { CompanyCountsResponseDto } from '@commerce/parties/dto/response/company-counts-response.dto';
import type { CompanyRegistrationResponseDto } from '@commerce/parties/dto/response/company-registration-response.dto';
import type { CompanyRegistrationTableResponseDto } from '@commerce/parties/dto/response/company-registration-table-response.dto';
import { AddCompanyAddressDto } from '@commerce/party-addresses/dto/request/add-company-address.dto';
import { UpdateCompanyAddressDto } from '@commerce/party-addresses/dto/request/update-company-address.dto';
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
import { LE_ENTITY_DETAILS } from '@vritti/commerce-permissions/entity-details';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { LegalEntityId } from '@/security/decorators';
import {
  ApiAddLegalEntityAddress,
  ApiAddLegalEntityContact,
  ApiAddLegalEntityIdentifier,
  ApiCreateLegalEntityBankAccount,
  ApiCreateLegalEntityCommunication,
  ApiCreateLegalEntityLicense,
  ApiCreateLegalEntityRegistration,
  ApiCreateLegalEntitySocialProfile,
  ApiDeleteLegalEntityBankAccount,
  ApiDeleteLegalEntityCommunication,
  ApiDeleteLegalEntityLicense,
  ApiDeleteLegalEntityRegistration,
  ApiDeleteLegalEntitySocialProfile,
  ApiFindEntityDetails,
  ApiFindEntityDetailsCounts,
  ApiListLegalEntityAddresses,
  ApiListLegalEntityBankAccounts,
  ApiListLegalEntityCommunications,
  ApiListLegalEntityContacts,
  ApiListLegalEntityIdentifiers,
  ApiListLegalEntityLicenses,
  ApiListLegalEntityRegistrations,
  ApiListLegalEntitySocialProfiles,
  ApiRemoveLegalEntityAddress,
  ApiRemoveLegalEntityContact,
  ApiRemoveLegalEntityIdentifier,
  ApiSetLegalEntityBankAccountActive,
  ApiSetLegalEntityRegistrationActive,
  ApiUpdateEntityDetails,
  ApiUpdateLegalEntityAddress,
  ApiUpdateLegalEntityBankAccount,
  ApiUpdateLegalEntityCommunication,
  ApiUpdateLegalEntityContact,
  ApiUpdateLegalEntityLicense,
  ApiUpdateLegalEntityRegistration,
  ApiUpdateLegalEntitySocialProfile,
} from './docs/entity-details-gateway.docs';
import type { EntityDetailsResponseDto } from './dto/response/entity-details-response.dto';
import { LeEntityDetailsGatewayService } from './services/entity-details-gateway.service';

@ApiTags('Commerce - Entity Details')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_ENTITY_DETAILS.featureCode)
@Controller('le/entity-details')
export class LeEntityDetailsGatewayController {
  private readonly logger = new Logger(LeEntityDetailsGatewayController.name);

  constructor(private readonly service: LeEntityDetailsGatewayService) {}

  // Links a person to the legal entity as a contact
  @Post('contacts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.contacts.add)
  @ApiAddLegalEntityContact()
  addContact(@Body() dto: AddCompanyContactDto): Promise<CreateResponseDto<CompanyContactResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/contacts');
    return this.service.addContact(dto);
  }

  // Adds a tax registration to the legal entity
  @Post('registrations')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.taxRegistrations.add)
  @ApiCreateLegalEntityRegistration()
  createRegistration(
    @Body() dto: CreateCompanyRegistrationDto,
  ): Promise<CreateResponseDto<CompanyRegistrationResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/registrations');
    return this.service.createRegistration(dto);
  }

  // Adds an identifier to the legal entity
  @Post('identifiers')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.identifiers.add)
  @ApiAddLegalEntityIdentifier()
  addIdentifier(@Body() dto: AddCompanyIdentifierDto): Promise<CreateResponseDto<PartyIdentifierResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/identifiers');
    return this.service.addIdentifier(dto);
  }

  // Adds an address to the legal entity
  @Post('addresses')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.addresses.add)
  @ApiAddLegalEntityAddress()
  addAddress(@Body() dto: AddCompanyAddressDto): Promise<CreateResponseDto<PartyAddressResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/addresses');
    return this.service.addAddress(dto);
  }

  // Adds a license to the legal entity
  @Post('licenses')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.licenses.add)
  @ApiCreateLegalEntityLicense()
  createLicense(@Body() dto: CreateCompanyLicenseDto): Promise<CreateResponseDto<PartyLicenseResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/licenses');
    return this.service.createLicense(dto);
  }

  // Adds a bank account to the legal entity
  @Post('bank-accounts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.bankAccounts.add)
  @ApiCreateLegalEntityBankAccount()
  createBankAccount(@Body() dto: CreateCompanyBankAccountDto): Promise<CreateResponseDto<PartyBankAccountResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/bank-accounts');
    return this.service.createBankAccount(dto);
  }

  // Adds a communication to the legal entity
  @Post('communications')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.communications.add)
  @ApiCreateLegalEntityCommunication()
  createCommunication(
    @Body() dto: CreateCompanyCommunicationDto,
  ): Promise<CreateResponseDto<PartyCommunicationResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/communications');
    return this.service.createCommunication(dto);
  }

  // Adds a social profile to the legal entity
  @Post('social-profiles')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_ENTITY_DETAILS.socialProfiles.add)
  @ApiCreateLegalEntitySocialProfile()
  createSocialProfile(
    @Body() dto: CreateCompanySocialProfileDto,
  ): Promise<CreateResponseDto<PartySocialProfileResponseDto>> {
    this.logger.log('POST /commerce-api/le/entity-details/social-profiles');
    return this.service.createSocialProfile(dto);
  }

  // Updates the legal entity's business details
  @Patch()
  @RequirePermission(LE_ENTITY_DETAILS.edit)
  @ApiUpdateEntityDetails()
  update(@Body() dto: UpdateCompanyDto): Promise<SuccessResponseDto> {
    this.logger.log('PATCH /commerce-api/le/entity-details');
    return this.service.update(dto);
  }

  // Updates a contact of the legal entity
  @Patch('contacts/:relationshipId')
  @RequirePermission(LE_ENTITY_DETAILS.contacts.edit)
  @ApiUpdateLegalEntityContact()
  updateContact(
    @Param('relationshipId', new ParseUUIDPipe()) relationshipId: string,
    @Body() dto: UpdateCompanyContactDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/contacts/${relationshipId}`);
    return this.service.updateContact(relationshipId, dto);
  }

  // Updates a tax registration of the legal entity
  @Patch('registrations/:regId')
  @RequirePermission(LE_ENTITY_DETAILS.taxRegistrations.edit)
  @ApiUpdateLegalEntityRegistration()
  updateRegistration(
    @Param('regId', new ParseUUIDPipe()) regId: string,
    @Body() dto: UpdateCompanyRegistrationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/registrations/${regId}`);
    return this.service.updateRegistration(regId, dto);
  }

  // Updates an address of the legal entity
  @Patch('addresses/:addressId')
  @RequirePermission(LE_ENTITY_DETAILS.addresses.edit)
  @ApiUpdateLegalEntityAddress()
  updateAddress(
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
    @Body() dto: UpdateCompanyAddressDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/addresses/${addressId}`);
    return this.service.updateAddress(addressId, dto);
  }

  // Updates a license of the legal entity
  @Patch('licenses/:licenseId')
  @RequirePermission(LE_ENTITY_DETAILS.licenses.edit)
  @ApiUpdateLegalEntityLicense()
  updateLicense(
    @Param('licenseId', new ParseUUIDPipe()) licenseId: string,
    @Body() dto: UpdateCompanyLicenseDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/licenses/${licenseId}`);
    return this.service.updateLicense(licenseId, dto);
  }

  // Updates a bank account of the legal entity
  @Patch('bank-accounts/:accountId')
  @RequirePermission(LE_ENTITY_DETAILS.bankAccounts.edit)
  @ApiUpdateLegalEntityBankAccount()
  updateBankAccount(
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: UpdateCompanyBankAccountDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/bank-accounts/${accountId}`);
    return this.service.updateBankAccount(accountId, dto);
  }

  // Updates a communication of the legal entity
  @Patch('communications/:communicationId')
  @RequirePermission(LE_ENTITY_DETAILS.communications.edit)
  @ApiUpdateLegalEntityCommunication()
  updateCommunication(
    @Param('communicationId', new ParseUUIDPipe()) communicationId: string,
    @Body() dto: UpdateCompanyCommunicationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/communications/${communicationId}`);
    return this.service.updateCommunication(communicationId, dto);
  }

  // Updates a social profile of the legal entity
  @Patch('social-profiles/:profileId')
  @RequirePermission(LE_ENTITY_DETAILS.socialProfiles.edit)
  @ApiUpdateLegalEntitySocialProfile()
  updateSocialProfile(
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() dto: UpdateCompanySocialProfileDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/social-profiles/${profileId}`);
    return this.service.updateSocialProfile(profileId, dto);
  }

  // Activates or retires a bank account of the legal entity
  @Patch('bank-accounts/:accountId/active')
  @RequirePermission(LE_ENTITY_DETAILS.bankAccounts.edit)
  @ApiSetLegalEntityBankAccountActive()
  setBankAccountActive(
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: SetBankAccountActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/bank-accounts/${accountId}/active`);
    return this.service.setBankAccountActive(accountId, dto.isActive);
  }

  // Activates or retires a tax registration of the legal entity
  @Patch('registrations/:regId/active')
  @RequirePermission(LE_ENTITY_DETAILS.taxRegistrations.edit)
  @ApiSetLegalEntityRegistrationActive()
  setRegistrationActive(
    @Param('regId', new ParseUUIDPipe()) regId: string,
    @Body() dto: SetRegistrationActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/entity-details/registrations/${regId}/active`);
    return this.service.setRegistrationActive(regId, dto.isActive);
  }

  // Returns the legal entity's details with its read-only structure details
  @Get()
  @RequirePermission(LE_ENTITY_DETAILS.view)
  @ApiFindEntityDetails()
  find(@LegalEntityId() legalEntityId: string | undefined): Promise<EntityDetailsResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details');
    return this.service.find(legalEntityId);
  }

  // Returns the legal entity's contacts for the data table
  @Get('contacts/table')
  @RequirePermission(LE_ENTITY_DETAILS.contacts.view)
  @ApiListLegalEntityContacts()
  listContacts(@UserId() userId: string): Promise<CompanyContactTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/contacts/table');
    return this.service.listContacts(userId);
  }

  // Returns the legal entity's tax registrations for the data table
  @Get('registrations/table')
  @RequirePermission(LE_ENTITY_DETAILS.taxRegistrations.view)
  @ApiListLegalEntityRegistrations()
  listRegistrations(@UserId() userId: string): Promise<CompanyRegistrationTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/registrations/table');
    return this.service.listRegistrations(userId);
  }

  // Returns the legal entity's identifiers for the data table
  @Get('identifiers/table')
  @RequirePermission(LE_ENTITY_DETAILS.identifiers.view)
  @ApiListLegalEntityIdentifiers()
  listIdentifiers(@UserId() userId: string): Promise<PartyIdentifierTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/identifiers/table');
    return this.service.listIdentifiers(userId);
  }

  // Returns the legal entity's addresses for the data table
  @Get('addresses/table')
  @RequirePermission(LE_ENTITY_DETAILS.addresses.view)
  @ApiListLegalEntityAddresses()
  listAddresses(@UserId() userId: string): Promise<PartyAddressTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/addresses/table');
    return this.service.listAddresses(userId);
  }

  // Returns the legal entity's licenses for the data table
  @Get('licenses/table')
  @RequirePermission(LE_ENTITY_DETAILS.licenses.view)
  @ApiListLegalEntityLicenses()
  listLicenses(@UserId() userId: string): Promise<PartyLicenseTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/licenses/table');
    return this.service.listLicenses(userId);
  }

  // Returns the legal entity's bank accounts for the data table
  @Get('bank-accounts/table')
  @RequirePermission(LE_ENTITY_DETAILS.bankAccounts.view)
  @ApiListLegalEntityBankAccounts()
  listBankAccounts(@UserId() userId: string): Promise<PartyBankAccountTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/bank-accounts/table');
    return this.service.listBankAccounts(userId);
  }

  // Returns the legal entity's communications for the data table
  @Get('communications/table')
  @RequirePermission(LE_ENTITY_DETAILS.communications.view)
  @ApiListLegalEntityCommunications()
  listCommunications(@UserId() userId: string): Promise<PartyCommunicationTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/communications/table');
    return this.service.listCommunications(userId);
  }

  // Returns the legal entity's social profiles for the data table
  @Get('social-profiles/table')
  @RequirePermission(LE_ENTITY_DETAILS.socialProfiles.view)
  @ApiListLegalEntitySocialProfiles()
  listSocialProfiles(@UserId() userId: string): Promise<PartySocialProfileTableResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/social-profiles/table');
    return this.service.listSocialProfiles(userId);
  }

  // Counts the rows each tab of Entity Details lists
  @Get('counts')
  @RequirePermission(LE_ENTITY_DETAILS.view)
  @ApiFindEntityDetailsCounts()
  findCounts(): Promise<CompanyCountsResponseDto> {
    this.logger.log('GET /commerce-api/le/entity-details/counts');
    return this.service.findCounts();
  }

  // Removes a contact of the legal entity
  @Delete('contacts/:relationshipId')
  @RequirePermission(LE_ENTITY_DETAILS.contacts.delete)
  @ApiRemoveLegalEntityContact()
  removeContact(@Param('relationshipId', new ParseUUIDPipe()) relationshipId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/contacts/${relationshipId}`);
    return this.service.removeContact(relationshipId);
  }

  // Removes a tax registration of the legal entity
  @Delete('registrations/:regId')
  @RequirePermission(LE_ENTITY_DETAILS.taxRegistrations.delete)
  @ApiDeleteLegalEntityRegistration()
  deleteRegistration(@Param('regId', new ParseUUIDPipe()) regId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/registrations/${regId}`);
    return this.service.deleteRegistration(regId);
  }

  // Removes an identifier of the legal entity
  @Delete('identifiers/:identifierId')
  @RequirePermission(LE_ENTITY_DETAILS.identifiers.delete)
  @ApiRemoveLegalEntityIdentifier()
  removeIdentifier(@Param('identifierId', new ParseUUIDPipe()) identifierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/identifiers/${identifierId}`);
    return this.service.removeIdentifier(identifierId);
  }

  // Removes an address of the legal entity
  @Delete('addresses/:addressId')
  @RequirePermission(LE_ENTITY_DETAILS.addresses.delete)
  @ApiRemoveLegalEntityAddress()
  removeAddress(@Param('addressId', new ParseUUIDPipe()) addressId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/addresses/${addressId}`);
    return this.service.removeAddress(addressId);
  }

  // Removes a license of the legal entity
  @Delete('licenses/:licenseId')
  @RequirePermission(LE_ENTITY_DETAILS.licenses.delete)
  @ApiDeleteLegalEntityLicense()
  deleteLicense(@Param('licenseId', new ParseUUIDPipe()) licenseId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/licenses/${licenseId}`);
    return this.service.deleteLicense(licenseId);
  }

  // Removes a bank account of the legal entity
  @Delete('bank-accounts/:accountId')
  @RequirePermission(LE_ENTITY_DETAILS.bankAccounts.delete)
  @ApiDeleteLegalEntityBankAccount()
  deleteBankAccount(@Param('accountId', new ParseUUIDPipe()) accountId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/bank-accounts/${accountId}`);
    return this.service.deleteBankAccount(accountId);
  }

  // Removes a communication of the legal entity
  @Delete('communications/:communicationId')
  @RequirePermission(LE_ENTITY_DETAILS.communications.delete)
  @ApiDeleteLegalEntityCommunication()
  deleteCommunication(
    @Param('communicationId', new ParseUUIDPipe()) communicationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/communications/${communicationId}`);
    return this.service.deleteCommunication(communicationId);
  }

  // Removes a social profile of the legal entity
  @Delete('social-profiles/:profileId')
  @RequirePermission(LE_ENTITY_DETAILS.socialProfiles.delete)
  @ApiDeleteLegalEntitySocialProfile()
  deleteSocialProfile(@Param('profileId', new ParseUUIDPipe()) profileId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/entity-details/social-profiles/${profileId}`);
    return this.service.deleteSocialProfile(profileId);
  }
}
