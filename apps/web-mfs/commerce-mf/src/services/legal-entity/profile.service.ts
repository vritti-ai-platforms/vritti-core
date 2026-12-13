import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddCompanyContactPayload,
  CompanyContactRow,
  CompanyContactsTableResponse,
  UpdateCompanyContactPayload,
} from '@/schemas/companies';
import type { LegalEntityProfile, LegalEntityProfileCounts } from '@/schemas/legal-entity-profile';
import type { AddAddressPayload, PartyAddressesTableResponse, PartyAddressRow } from '@/schemas/party-addresses';
import type {
  CreatePartyBankAccountPayload,
  PartyBankAccountPayload,
  PartyBankAccountRow,
  PartyBankAccountsTableResponse,
} from '@/schemas/party-bank-accounts';
import type {
  PartyCommunicationPayload,
  PartyCommunicationRow,
  PartyCommunicationsTableResponse,
  PartyCommunicationUpdatePayload,
} from '@/schemas/party-communications';
import type {
  AddIdentifierPayload,
  PartyIdentifierRow,
  PartyIdentifiersTableResponse,
} from '@/schemas/party-identifiers';
import type { PartyLicensePayload, PartyLicenseRow, PartyLicensesTableResponse } from '@/schemas/party-licenses';
import type {
  PartyRegistrationPayload,
  PartyRegistrationsTableResponse,
  PartyTaxRegistrationRow,
} from '@/schemas/party-registrations';

const BASE = 'commerce-api/le/profile';

// Fetches the session legal entity's profile: its own details from core and the party that holds its business details
export function getLegalEntityProfile(): Promise<LegalEntityProfile> {
  return axios.get<LegalEntityProfile>(BASE).then((r) => r.data);
}

// Fetches how many rows each tab of the legal entity's profile lists
export function getLegalEntityProfileCounts(): Promise<LegalEntityProfileCounts> {
  return axios.get<LegalEntityProfileCounts>(`${BASE}/counts`).then((r) => r.data);
}

export function getLegalEntityAddresses(): Promise<PartyAddressesTableResponse> {
  return axios.get<PartyAddressesTableResponse>(`${BASE}/addresses/table`).then((r) => r.data);
}

export function addLegalEntityAddress(data: AddAddressPayload): Promise<PartyAddressRow> {
  return axios.post<CreateResponse<PartyAddressRow>>(`${BASE}/addresses`, data).then((r) => r.data.data);
}

export function updateLegalEntityAddress({
  addressId,
  data,
}: {
  addressId: string;
  data: AddAddressPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/addresses/${addressId}`, data).then((r) => r.data);
}

export function removeLegalEntityAddress(addressId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/addresses/${addressId}`).then((r) => r.data);
}

export function getLegalEntityCommunications(): Promise<PartyCommunicationsTableResponse> {
  return axios.get<PartyCommunicationsTableResponse>(`${BASE}/communications/table`).then((r) => r.data);
}

export function createLegalEntityCommunication(data: PartyCommunicationPayload): Promise<PartyCommunicationRow> {
  return axios.post<CreateResponse<PartyCommunicationRow>>(`${BASE}/communications`, data).then((r) => r.data.data);
}

export function updateLegalEntityCommunication({
  communicationId,
  data,
}: {
  communicationId: string;
  data: PartyCommunicationUpdatePayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/communications/${communicationId}`, data).then((r) => r.data);
}

export function deleteLegalEntityCommunication(communicationId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/communications/${communicationId}`).then((r) => r.data);
}

export function getLegalEntityContacts(): Promise<CompanyContactsTableResponse> {
  return axios.get<CompanyContactsTableResponse>(`${BASE}/contacts/table`).then((r) => r.data);
}

export function addLegalEntityContact(data: AddCompanyContactPayload): Promise<CompanyContactRow> {
  return axios.post<CreateResponse<CompanyContactRow>>(`${BASE}/contacts`, data).then((r) => r.data.data);
}

export function updateLegalEntityContact({
  companyContactId,
  data,
}: {
  companyContactId: string;
  data: UpdateCompanyContactPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/contacts/${companyContactId}`, data).then((r) => r.data);
}

export function removeLegalEntityContact(companyContactId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/contacts/${companyContactId}`).then((r) => r.data);
}

export function getLegalEntityIdentifiers(): Promise<PartyIdentifiersTableResponse> {
  return axios.get<PartyIdentifiersTableResponse>(`${BASE}/identifiers/table`).then((r) => r.data);
}

export function addLegalEntityIdentifier(data: AddIdentifierPayload): Promise<PartyIdentifierRow> {
  return axios.post<CreateResponse<PartyIdentifierRow>>(`${BASE}/identifiers`, data).then((r) => r.data.data);
}

export function removeLegalEntityIdentifier(identifierId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/identifiers/${identifierId}`).then((r) => r.data);
}

export function getLegalEntityLicenses(): Promise<PartyLicensesTableResponse> {
  return axios.get<PartyLicensesTableResponse>(`${BASE}/licenses/table`).then((r) => r.data);
}

export function createLegalEntityLicense(data: PartyLicensePayload): Promise<PartyLicenseRow> {
  return axios.post<CreateResponse<PartyLicenseRow>>(`${BASE}/licenses`, data).then((r) => r.data.data);
}

export function updateLegalEntityLicense({
  licenseId,
  data,
}: {
  licenseId: string;
  data: PartyLicensePayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/licenses/${licenseId}`, data).then((r) => r.data);
}

export function deleteLegalEntityLicense(licenseId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/licenses/${licenseId}`).then((r) => r.data);
}

export function getLegalEntityRegistrations(): Promise<PartyRegistrationsTableResponse> {
  return axios.get<PartyRegistrationsTableResponse>(`${BASE}/registrations/table`).then((r) => r.data);
}

export function createLegalEntityRegistration(data: PartyRegistrationPayload): Promise<PartyTaxRegistrationRow> {
  return axios.post<CreateResponse<PartyTaxRegistrationRow>>(`${BASE}/registrations`, data).then((r) => r.data.data);
}

export function updateLegalEntityRegistration({
  registrationId,
  data,
}: {
  registrationId: string;
  data: PartyRegistrationPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/registrations/${registrationId}`, data).then((r) => r.data);
}

export function setLegalEntityRegistrationActive({
  registrationId,
  isActive,
}: {
  registrationId: string;
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/registrations/${registrationId}/active`, { isActive })
    .then((r) => r.data);
}

export function deleteLegalEntityRegistration(registrationId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/registrations/${registrationId}`).then((r) => r.data);
}

export function getLegalEntityBankAccounts(): Promise<PartyBankAccountsTableResponse> {
  return axios.get<PartyBankAccountsTableResponse>(`${BASE}/bank-accounts/table`).then((r) => r.data);
}

export function createLegalEntityBankAccount(data: CreatePartyBankAccountPayload): Promise<PartyBankAccountRow> {
  return axios.post<CreateResponse<PartyBankAccountRow>>(`${BASE}/bank-accounts`, data).then((r) => r.data.data);
}

export function updateLegalEntityBankAccount({
  bankAccountId,
  data,
}: {
  bankAccountId: string;
  data: PartyBankAccountPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/bank-accounts/${bankAccountId}`, data).then((r) => r.data);
}

// Activates or retires a bank account through its status endpoint
export function setLegalEntityBankAccountActive({
  bankAccountId,
  isActive,
}: {
  bankAccountId: string;
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/bank-accounts/${bankAccountId}/active`, { isActive })
    .then((r) => r.data);
}

export function deleteLegalEntityBankAccount(bankAccountId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/bank-accounts/${bankAccountId}`).then((r) => r.data);
}
