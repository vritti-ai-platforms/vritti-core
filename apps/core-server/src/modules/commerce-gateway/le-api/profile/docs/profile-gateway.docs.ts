import { CompanyCountsResponseDto } from '@commerce/parties/dto/response/company-counts-response.dto';
import { CompanyRegistrationTableResponseDto } from '@commerce/parties/dto/response/company-registration-table-response.dto';
import { PartyAddressTableResponseDto } from '@commerce/party-addresses/dto/response/party-address-table-response.dto';
import { PartyBankAccountTableResponseDto } from '@commerce/party-bank-accounts/dto/response/party-bank-account-table-response.dto';
import { PartyCommunicationTableResponseDto } from '@commerce/party-communications/dto/response/party-communication-table-response.dto';
import { PartyIdentifierTableResponseDto } from '@commerce/party-identifiers/dto/response/party-identifier-table-response.dto';
import { PartyLicenseTableResponseDto } from '@commerce/party-licenses/dto/response/party-license-table-response.dto';
import { CompanyContactTableResponseDto } from '@commerce/party-relationships/dto/response/company-contact-table-response.dto';
import { PartySocialProfileTableResponseDto } from '@commerce/party-social-profiles/dto/response/party-social-profile-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { LegalEntityProfileResponseDto } from '../dto/response/legal-entity-profile-response.dto';

const NO_CONTEXT = { status: 400, description: 'A legal entity context is required.' };

export function ApiAddLegalEntityContact() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a contact', description: 'Links a person to the legal entity as a contact.' }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiCreateLegalEntityRegistration() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a tax registration',
      description: 'Adds a GST/VAT registration to the legal entity; a GSTIN must name its state.',
    }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiAddLegalEntityIdentifier() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add an identifier',
      description: 'Adds an identifier (PAN, CIN, …) to the legal entity.',
    }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiAddLegalEntityAddress() {
  return applyDecorators(
    ApiOperation({ summary: 'Add an address', description: 'Adds an address to the legal entity.' }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiCreateLegalEntityLicense() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a license', description: 'Adds a license to the legal entity.' }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiCreateLegalEntityBankAccount() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a bank account', description: 'Adds a bank account to the legal entity.' }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiCreateLegalEntityCommunication() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add a communication',
      description: 'Adds an email, phone or other channel to the legal entity.',
    }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiCreateLegalEntitySocialProfile() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a social profile', description: 'Adds a social profile to the legal entity.' }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiUpdateLegalEntityProfile() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update the profile',
      description:
        "Updates the legal entity's business details. Its name and country come from the organization structure and cannot change here.",
    }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiUpdateLegalEntityContact() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a contact' }),
    ApiParam({ name: 'relationshipId', description: 'Contact link ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiUpdateLegalEntityRegistration() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a tax registration' }),
    ApiParam({ name: 'regId', description: 'Tax registration ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiUpdateLegalEntityAddress() {
  return applyDecorators(
    ApiOperation({ summary: 'Update an address' }),
    ApiParam({ name: 'addressId', description: 'Address ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiUpdateLegalEntityLicense() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a license' }),
    ApiParam({ name: 'licenseId', description: 'License ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiUpdateLegalEntityBankAccount() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a bank account' }),
    ApiParam({ name: 'accountId', description: 'Bank account ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiUpdateLegalEntityCommunication() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a communication' }),
    ApiParam({ name: 'communicationId', description: 'Communication ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiUpdateLegalEntitySocialProfile() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a social profile' }),
    ApiParam({ name: 'profileId', description: 'Social profile ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiSetLegalEntityBankAccountActive() {
  return applyDecorators(
    ApiOperation({
      summary: 'Activate or retire a bank account',
      description: 'Refused while a payout pays into the account.',
    }),
    ApiParam({ name: 'accountId', description: 'Bank account ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiSetLegalEntityRegistrationActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Activate or retire a tax registration' }),
    ApiParam({ name: 'regId', description: 'Tax registration ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiFindLegalEntityProfile() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the legal entity profile',
      description:
        "The legal entity's business-partner record, with its read-only name, code, country and currency from the organization structure.",
    }),
    ApiResponse({ status: 200, type: LegalEntityProfileResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityContacts() {
  return applyDecorators(
    ApiOperation({ summary: 'Contacts table' }),
    ApiResponse({ status: 200, type: CompanyContactTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityRegistrations() {
  return applyDecorators(
    ApiOperation({ summary: 'Tax registrations table' }),
    ApiResponse({ status: 200, type: CompanyRegistrationTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityIdentifiers() {
  return applyDecorators(
    ApiOperation({ summary: 'Identifiers table' }),
    ApiResponse({ status: 200, type: PartyIdentifierTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityAddresses() {
  return applyDecorators(
    ApiOperation({ summary: 'Addresses table' }),
    ApiResponse({ status: 200, type: PartyAddressTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityLicenses() {
  return applyDecorators(
    ApiOperation({ summary: 'Licenses table' }),
    ApiResponse({ status: 200, type: PartyLicenseTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityBankAccounts() {
  return applyDecorators(
    ApiOperation({ summary: 'Bank accounts table' }),
    ApiResponse({ status: 200, type: PartyBankAccountTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntityCommunications() {
  return applyDecorators(
    ApiOperation({ summary: 'Communications table' }),
    ApiResponse({ status: 200, type: PartyCommunicationTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiListLegalEntitySocialProfiles() {
  return applyDecorators(
    ApiOperation({ summary: 'Social profiles table' }),
    ApiResponse({ status: 200, type: PartySocialProfileTableResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiFindLegalEntityProfileCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count the profile's tab rows",
      description: "One count per tab of the legal entity's profile, so each tab can show how many rows it lists.",
    }),
    ApiResponse({ status: 200, type: CompanyCountsResponseDto }),
    ApiResponse(NO_CONTEXT),
  );
}

export function ApiRemoveLegalEntityContact() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a contact' }),
    ApiParam({ name: 'relationshipId', description: 'Contact link ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiDeleteLegalEntityRegistration() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a tax registration' }),
    ApiParam({ name: 'regId', description: 'Tax registration ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiRemoveLegalEntityIdentifier() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an identifier' }),
    ApiParam({ name: 'identifierId', description: 'Identifier ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiRemoveLegalEntityAddress() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove an address' }),
    ApiParam({ name: 'addressId', description: 'Address ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiDeleteLegalEntityLicense() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a license' }),
    ApiParam({ name: 'licenseId', description: 'License ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiDeleteLegalEntityBankAccount() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a bank account', description: 'Refused while a payout pays into the account.' }),
    ApiParam({ name: 'accountId', description: 'Bank account ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiDeleteLegalEntityCommunication() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a communication' }),
    ApiParam({ name: 'communicationId', description: 'Communication ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}

export function ApiDeleteLegalEntitySocialProfile() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a social profile' }),
    ApiParam({ name: 'profileId', description: 'Social profile ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse(NO_CONTEXT),
    ApiResponse({ status: 404, description: 'Not found on this legal entity.' }),
  );
}
