import { CreatePersonDto } from '@commerce/parties/dto/request/create-person.dto';
import { CreatePersonRegistrationDto } from '@commerce/parties/dto/request/create-person-registration.dto';
import { SetRegistrationActiveDto } from '@commerce/parties/dto/request/set-registration-active.dto';
import { UpdatePersonDto } from '@commerce/parties/dto/request/update-person.dto';
import { UpdatePersonRegistrationDto } from '@commerce/parties/dto/request/update-person-registration.dto';
import type { PersonCountsResponseDto } from '@commerce/parties/dto/response/person-counts-response.dto';
import type { PersonRegistrationResponseDto } from '@commerce/parties/dto/response/person-registration-response.dto';
import type { PersonRegistrationTableResponseDto } from '@commerce/parties/dto/response/person-registration-table-response.dto';
import type { PersonResponseDto } from '@commerce/parties/dto/response/person-response.dto';
import type { PersonTableResponseDto } from '@commerce/parties/dto/response/person-table-response.dto';
import { AddPersonAddressDto } from '@commerce/party-addresses/dto/request/add-person-address.dto';
import { UpdatePersonAddressDto } from '@commerce/party-addresses/dto/request/update-person-address.dto';
import type { PartyAddressResponseDto } from '@commerce/party-addresses/dto/response/party-address-response.dto';
import type { PartyAddressTableResponseDto } from '@commerce/party-addresses/dto/response/party-address-table-response.dto';
import { CreatePersonBankAccountDto } from '@commerce/party-bank-accounts/dto/request/create-person-bank-account.dto';
import { SetBankAccountActiveDto } from '@commerce/party-bank-accounts/dto/request/set-bank-account-active.dto';
import { UpdatePersonBankAccountDto } from '@commerce/party-bank-accounts/dto/request/update-person-bank-account.dto';
import type { PartyBankAccountResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-response.dto';
import type { PartyBankAccountTableResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-table-response.dto';
import { CreatePersonCommunicationDto } from '@commerce/party-communications/dto/request/create-person-communication.dto';
import { UpdatePersonCommunicationDto } from '@commerce/party-communications/dto/request/update-person-communication.dto';
import type { PartyCommunicationResponseDto } from '@commerce/party-communications/dto/response/party-communication-response.dto';
import type { PartyCommunicationTableResponseDto } from '@commerce/party-communications/dto/response/party-communication-table-response.dto';
import { AddPersonIdentifierDto } from '@commerce/party-identifiers/dto/request/add-person-identifier.dto';
import type { PartyIdentifierResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-response.dto';
import type { PartyIdentifierTableResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-table-response.dto';
import { CreatePersonLicenseDto } from '@commerce/party-licenses/dto/request/create-person-license.dto';
import { UpdatePersonLicenseDto } from '@commerce/party-licenses/dto/request/update-person-license.dto';
import type { PartyLicenseResponseDto } from '@commerce/party-licenses/dto/response/party-license-response.dto';
import type { PartyLicenseTableResponseDto } from '@commerce/party-licenses/dto/response/party-license-table-response.dto';
import type { PersonCompanyTableResponseDto } from '@commerce/party-relationships/dto/response/person-company-table-response.dto';
import { CreatePersonSocialProfileDto } from '@commerce/party-social-profiles/dto/request/create-person-social-profile.dto';
import { UpdatePersonSocialProfileDto } from '@commerce/party-social-profiles/dto/request/update-person-social-profile.dto';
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_PEOPLE } from '@vritti/commerce-permissions/people';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { ApiFindPersonCounts } from './docs/people-gateway.docs';
import { PeopleShopperQueryDto } from './dto/request/people-party.dto';
import { PeopleGatewayService, type StaffWishlistItemRow } from './services/people-gateway.service';

const DEFAULT_CURRENCY = 'INR';

@ApiTags('Commerce - People')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_PEOPLE.featureCode)
@Controller('org/people')
export class PeopleGatewayController {
  private readonly logger = new Logger(PeopleGatewayController.name);

  constructor(private readonly service: PeopleGatewayService) {}

  // Creates a new person
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.add)
  create(@Body() dto: CreatePersonDto): Promise<CreateResponseDto<PersonResponseDto>> {
    this.logger.log('POST /commerce-api/org/people');
    return this.service.create(dto);
  }

  // Adds an identifier to a person
  @Post(':id/identifiers')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.identifiers.add)
  addIdentifier(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddPersonIdentifierDto,
  ): Promise<CreateResponseDto<PartyIdentifierResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/identifiers`);
    return this.service.addIdentifier(id, dto);
  }

  // Adds an address to a person
  @Post(':id/addresses')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.addresses.add)
  addAddress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddPersonAddressDto,
  ): Promise<CreateResponseDto<PartyAddressResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/addresses`);
    return this.service.addAddress(id, dto);
  }

  // Creates a tax registration for a person
  @Post(':id/registrations')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.registrations.add)
  createRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePersonRegistrationDto,
  ): Promise<CreateResponseDto<PersonRegistrationResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/registrations`);
    return this.service.createRegistration(id, dto);
  }

  // Creates a license for a person
  @Post(':id/licenses')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.licenses.add)
  createLicense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePersonLicenseDto,
  ): Promise<CreateResponseDto<PartyLicenseResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/licenses`);
    return this.service.createLicense(id, dto);
  }

  // Creates a bank account for a person
  @Post(':id/bank-accounts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.bankAccounts.add)
  createBankAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePersonBankAccountDto,
  ): Promise<CreateResponseDto<PartyBankAccountResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/bank-accounts`);
    return this.service.createBankAccount(id, dto);
  }

  // Creates a communication for a person
  @Post(':id/communications')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.communications.add)
  createCommunication(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePersonCommunicationDto,
  ): Promise<CreateResponseDto<PartyCommunicationResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/communications`);
    return this.service.createCommunication(id, dto);
  }

  // Creates a social profile for a person
  @Post(':id/social-profiles')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PEOPLE.socialProfiles.add)
  createSocialProfile(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePersonSocialProfileDto,
  ): Promise<CreateResponseDto<PartySocialProfileResponseDto>> {
    this.logger.log(`POST /commerce-api/org/people/${id}/social-profiles`);
    return this.service.createSocialProfile(id, dto);
  }

  // Updates a person by ID
  @Patch(':id')
  @RequirePermission(ORG_PEOPLE.edit)
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdatePersonDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}`);
    return this.service.update(id, dto);
  }

  // Updates an address of a person
  @Patch(':id/addresses/:addressId')
  @RequirePermission(ORG_PEOPLE.addresses.edit)
  updateAddress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
    @Body() dto: UpdatePersonAddressDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/addresses/${addressId}`);
    return this.service.updateAddress(addressId, dto);
  }

  // Updates a person tax registration
  @Patch(':id/registrations/:registrationId')
  @RequirePermission(ORG_PEOPLE.registrations.edit)
  updateRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('registrationId', new ParseUUIDPipe()) registrationId: string,
    @Body() dto: UpdatePersonRegistrationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/registrations/${registrationId}`);
    return this.service.updateRegistration(registrationId, dto);
  }

  // Updates a person license
  @Patch(':id/licenses/:licenseId')
  @RequirePermission(ORG_PEOPLE.licenses.edit)
  updateLicense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('licenseId', new ParseUUIDPipe()) licenseId: string,
    @Body() dto: UpdatePersonLicenseDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/licenses/${licenseId}`);
    return this.service.updateLicense(licenseId, dto);
  }

  // Updates a person bank account
  @Patch(':id/bank-accounts/:accountId')
  @RequirePermission(ORG_PEOPLE.bankAccounts.edit)
  updateBankAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: UpdatePersonBankAccountDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/bank-accounts/${accountId}`);
    return this.service.updateBankAccount(accountId, dto);
  }

  // Updates a person communication
  @Patch(':id/communications/:communicationId')
  @RequirePermission(ORG_PEOPLE.communications.edit)
  updateCommunication(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('communicationId', new ParseUUIDPipe()) communicationId: string,
    @Body() dto: UpdatePersonCommunicationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/communications/${communicationId}`);
    return this.service.updateCommunication(communicationId, dto);
  }

  // Updates a person social profile
  @Patch(':id/social-profiles/:profileId')
  @RequirePermission(ORG_PEOPLE.socialProfiles.edit)
  updateSocialProfile(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() dto: UpdatePersonSocialProfileDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/social-profiles/${profileId}`);
    return this.service.updateSocialProfile(profileId, dto);
  }

  // Activates or retires a person bank account
  @Patch(':id/bank-accounts/:accountId/active')
  @RequirePermission(ORG_PEOPLE.bankAccounts.toggle)
  setBankAccountActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() dto: SetBankAccountActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/bank-accounts/${accountId}/active`);
    return this.service.setBankAccountActive(accountId, dto.isActive);
  }

  // Activates or retires a person tax registration
  @Patch(':id/registrations/:registrationId/active')
  @RequirePermission(ORG_PEOPLE.registrations.edit)
  setRegistrationActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('registrationId', new ParseUUIDPipe()) registrationId: string,
    @Body() dto: SetRegistrationActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/people/${id}/registrations/${registrationId}/active`);
    return this.service.setRegistrationActive(registrationId, dto.isActive);
  }

  // Returns a person by ID
  @Get(':id')
  @RequirePermission(ORG_PEOPLE.view)
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PersonResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated people for the data table
  @Get('table')
  @RequirePermission(ORG_PEOPLE.view)
  getTable(@UserId() userId: string): Promise<PersonTableResponseDto> {
    this.logger.log('GET /commerce-api/org/people/table');
    return this.service.findForTable(userId);
  }

  // Returns the companies a person is linked to for the data table
  @Get(':id/companies/table')
  @RequirePermission(ORG_PEOPLE.companies.view)
  getCompaniesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PersonCompanyTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/companies/table`);
    return this.service.findCompaniesForTable(id, userId);
  }

  // Returns the identifiers of a person for the data table
  @Get(':id/identifiers/table')
  @RequirePermission(ORG_PEOPLE.identifiers.view)
  listIdentifiers(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyIdentifierTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/identifiers/table`);
    return this.service.listIdentifiers(id, userId);
  }

  // Returns the addresses of a person for the data table
  @Get(':id/addresses/table')
  @RequirePermission(ORG_PEOPLE.addresses.view)
  listAddresses(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyAddressTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/addresses/table`);
    return this.service.listAddresses(id, userId);
  }

  // Returns the tax registrations of a person for the data table
  @Get(':id/registrations/table')
  @RequirePermission(ORG_PEOPLE.registrations.view)
  listRegistrations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PersonRegistrationTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/registrations/table`);
    return this.service.listRegistrations(id, userId);
  }

  // Returns the licenses of a person for the data table
  @Get(':id/licenses/table')
  @RequirePermission(ORG_PEOPLE.licenses.view)
  listLicenses(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyLicenseTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/licenses/table`);
    return this.service.listLicenses(id, userId);
  }

  // Returns the bank accounts of a person for the data table
  @Get(':id/bank-accounts/table')
  @RequirePermission(ORG_PEOPLE.bankAccounts.view)
  listBankAccounts(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyBankAccountTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/bank-accounts/table`);
    return this.service.listBankAccounts(id, userId);
  }

  // Returns the communications of a person for the data table
  @Get(':id/communications/table')
  @RequirePermission(ORG_PEOPLE.communications.view)
  listCommunications(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartyCommunicationTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/communications/table`);
    return this.service.listCommunications(id, userId);
  }

  // Returns the social profiles of a person for the data table
  @Get(':id/social-profiles/table')
  @RequirePermission(ORG_PEOPLE.socialProfiles.view)
  listSocialProfiles(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PartySocialProfileTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/social-profiles/table`);
    return this.service.listSocialProfiles(id, userId);
  }

  // What this person saved for later
  @Get(':id/wishlist')
  @RequirePermission(ORG_PEOPLE.wishlist.view)
  listWishlist(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PeopleShopperQueryDto,
  ): Promise<StaffWishlistItemRow[]> {
    this.logger.log(`GET /commerce-api/org/people/${id}/wishlist`);
    return this.service.listWishlist(id, query.currencyCode ?? DEFAULT_CURRENCY);
  }

  // Counts the rows each tab of a person's detail page lists
  @Get(':id/counts')
  @RequirePermission(ORG_PEOPLE.view)
  @ApiFindPersonCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PersonCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/people/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Deletes a person by ID
  @Delete(':id')
  @RequirePermission(ORG_PEOPLE.delete)
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}`);
    return this.service.delete(id);
  }

  // Removes an identifier from a person
  @Delete(':id/identifiers/:identifierId')
  @RequirePermission(ORG_PEOPLE.identifiers.delete)
  removeIdentifier(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('identifierId', new ParseUUIDPipe()) identifierId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/identifiers/${identifierId}`);
    return this.service.removeIdentifier(identifierId);
  }

  // Removes an address from a person
  @Delete(':id/addresses/:addressId')
  @RequirePermission(ORG_PEOPLE.addresses.delete)
  removeAddress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/addresses/${addressId}`);
    return this.service.removeAddress(addressId);
  }

  // Deletes a person tax registration
  @Delete(':id/registrations/:registrationId')
  @RequirePermission(ORG_PEOPLE.registrations.delete)
  deleteRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('registrationId', new ParseUUIDPipe()) registrationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/registrations/${registrationId}`);
    return this.service.deleteRegistration(registrationId);
  }

  // Deletes a person license
  @Delete(':id/licenses/:licenseId')
  @RequirePermission(ORG_PEOPLE.licenses.delete)
  deleteLicense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('licenseId', new ParseUUIDPipe()) licenseId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/licenses/${licenseId}`);
    return this.service.deleteLicense(licenseId);
  }

  // Deletes a person bank account
  @Delete(':id/bank-accounts/:accountId')
  @RequirePermission(ORG_PEOPLE.bankAccounts.delete)
  deleteBankAccount(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/bank-accounts/${accountId}`);
    return this.service.deleteBankAccount(accountId);
  }

  // Deletes a person communication
  @Delete(':id/communications/:communicationId')
  @RequirePermission(ORG_PEOPLE.communications.delete)
  deleteCommunication(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('communicationId', new ParseUUIDPipe()) communicationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/communications/${communicationId}`);
    return this.service.deleteCommunication(communicationId);
  }

  // Deletes a person social profile
  @Delete(':id/social-profiles/:profileId')
  @RequirePermission(ORG_PEOPLE.socialProfiles.delete)
  deleteSocialProfile(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/people/${id}/social-profiles/${profileId}`);
    return this.service.deleteSocialProfile(profileId);
  }
}
