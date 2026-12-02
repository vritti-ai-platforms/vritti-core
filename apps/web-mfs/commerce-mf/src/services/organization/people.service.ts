import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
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
  IdentifierType,
  PartyIdentifierRow,
  PartyIdentifiersTableResponse,
} from '@/schemas/party-identifiers';
import type { PartyLicensePayload, PartyLicenseRow, PartyLicensesTableResponse } from '@/schemas/party-licenses';
import type {
  PartyRegistrationPayload,
  PartyRegistrationsTableResponse,
  PartyTaxRegistrationRow,
} from '@/schemas/party-registrations';
import type {
  PartySocialProfilePayload,
  PartySocialProfileRow,
  PartySocialProfilesTableResponse,
} from '@/schemas/party-social-profiles';
import type { PeopleTableResponse, PersonCompaniesTableResponse, PersonCounts, PersonData } from '@/schemas/people';
import type { PersonWishlistRow } from '@/schemas/person-shopper';

export interface CreatePersonPayload {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  countryCode: string;
  identifierType?: IdentifierType;
  identifierValue?: string;
  isActive: boolean;
  address?: {
    line1: string;
    line2?: string;
    city?: string;
    region?: string;
    postalCode?: string;
    countryCode: string;
  };
}

export interface UpdatePersonPayload {
  firstName?: string;
  lastName?: string | null;
  email?: string;
  phone?: string | null;
  countryCode?: string;
  isActive?: boolean;
}

export function getPeopleTable(): Promise<PeopleTableResponse> {
  return axios.get<PeopleTableResponse>('commerce-api/org/people/table').then((r) => r.data);
}

export function getPerson(id: string): Promise<PersonData> {
  return axios.get<PersonData>(`commerce-api/org/people/${id}`).then((r) => r.data);
}

// Fetches how many rows each tab of a person's detail page lists
export function getPersonCounts(id: string): Promise<PersonCounts> {
  return axios.get<PersonCounts>(`commerce-api/org/people/${id}/counts`).then((r) => r.data);
}

export function createPerson(data: CreatePersonPayload): Promise<PersonData> {
  return axios.post<CreateResponse<PersonData>>('commerce-api/org/people', data).then((r) => r.data.data);
}

export function updatePerson({ id, data }: { id: string; data: UpdatePersonPayload }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/org/people/${id}`, data).then((r) => r.data);
}

export function deletePerson(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/org/people/${id}`).then((r) => r.data);
}
export function getPersonWishlist(id: string): Promise<PersonWishlistRow[]> {
  return axios.get<PersonWishlistRow[]>(`commerce-api/org/people/${id}/wishlist`).then((r) => r.data);
}

export function getPersonCompanies(id: string): Promise<PersonCompaniesTableResponse> {
  return axios.get<PersonCompaniesTableResponse>(`commerce-api/org/people/${id}/companies/table`).then((r) => r.data);
}

export function getPersonIdentifiers(id: string): Promise<PartyIdentifiersTableResponse> {
  return axios
    .get<PartyIdentifiersTableResponse>(`commerce-api/org/people/${id}/identifiers/table`)
    .then((r) => r.data);
}

export function addPersonIdentifier({
  personId,
  data,
}: {
  personId: string;
  data: AddIdentifierPayload;
}): Promise<PartyIdentifierRow> {
  return axios
    .post<CreateResponse<PartyIdentifierRow>>(`commerce-api/org/people/${personId}/identifiers`, data)
    .then((r) => r.data.data);
}

export function removePersonIdentifier({
  personId,
  identifierId,
}: {
  personId: string;
  identifierId: string;
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/org/people/${personId}/identifiers/${identifierId}`)
    .then((r) => r.data);
}

export function getPersonAddresses(id: string): Promise<PartyAddressesTableResponse> {
  return axios.get<PartyAddressesTableResponse>(`commerce-api/org/people/${id}/addresses/table`).then((r) => r.data);
}

export function addPersonAddress({
  partyId,
  data,
}: {
  partyId: string;
  data: AddAddressPayload;
}): Promise<PartyAddressRow> {
  return axios
    .post<CreateResponse<PartyAddressRow>>(`commerce-api/org/people/${partyId}/addresses`, data)
    .then((r) => r.data.data);
}

export function updatePersonAddress({
  partyId,
  addressId,
  data,
}: {
  partyId: string;
  addressId: string;
  data: AddAddressPayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${partyId}/addresses/${addressId}`, data)
    .then((r) => r.data);
}

export function removePersonAddress({
  partyId,
  addressId,
}: {
  partyId: string;
  addressId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/org/people/${partyId}/addresses/${addressId}`).then((r) => r.data);
}

export function getPersonRegistrations(id: string): Promise<PartyRegistrationsTableResponse> {
  return axios
    .get<PartyRegistrationsTableResponse>(`commerce-api/org/people/${id}/registrations/table`)
    .then((r) => r.data);
}

export function createPersonRegistration({
  personId,
  data,
}: {
  personId: string;
  data: PartyRegistrationPayload;
}): Promise<PartyTaxRegistrationRow> {
  return axios
    .post<CreateResponse<PartyTaxRegistrationRow>>(`commerce-api/org/people/${personId}/registrations`, data)
    .then((r) => r.data.data);
}

export function updatePersonRegistration({
  personId,
  registrationId,
  data,
}: {
  personId: string;
  registrationId: string;
  data: PartyRegistrationPayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/registrations/${registrationId}`, data)
    .then((r) => r.data);
}

export function setPersonRegistrationActive({
  personId,
  registrationId,
  isActive,
}: {
  personId: string;
  registrationId: string;
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/registrations/${registrationId}/active`, { isActive })
    .then((r) => r.data);
}

export function deletePersonRegistration({
  personId,
  registrationId,
}: {
  personId: string;
  registrationId: string;
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/org/people/${personId}/registrations/${registrationId}`)
    .then((r) => r.data);
}

export function getPersonLicenses(id: string): Promise<PartyLicensesTableResponse> {
  return axios.get<PartyLicensesTableResponse>(`commerce-api/org/people/${id}/licenses/table`).then((r) => r.data);
}

export function createPersonLicense({
  personId,
  data,
}: {
  personId: string;
  data: PartyLicensePayload;
}): Promise<PartyLicenseRow> {
  return axios
    .post<CreateResponse<PartyLicenseRow>>(`commerce-api/org/people/${personId}/licenses`, data)
    .then((r) => r.data.data);
}

export function updatePersonLicense({
  personId,
  licenseId,
  data,
}: {
  personId: string;
  licenseId: string;
  data: PartyLicensePayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/licenses/${licenseId}`, data)
    .then((r) => r.data);
}

export function deletePersonLicense({
  personId,
  licenseId,
}: {
  personId: string;
  licenseId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/org/people/${personId}/licenses/${licenseId}`).then((r) => r.data);
}

export function getPersonBankAccounts(id: string): Promise<PartyBankAccountsTableResponse> {
  return axios
    .get<PartyBankAccountsTableResponse>(`commerce-api/org/people/${id}/bank-accounts/table`)
    .then((r) => r.data);
}

export function createPersonBankAccount({
  personId,
  data,
}: {
  personId: string;
  data: CreatePartyBankAccountPayload;
}): Promise<PartyBankAccountRow> {
  return axios
    .post<CreateResponse<PartyBankAccountRow>>(`commerce-api/org/people/${personId}/bank-accounts`, data)
    .then((r) => r.data.data);
}

export function updatePersonBankAccount({
  personId,
  bankAccountId,
  data,
}: {
  personId: string;
  bankAccountId: string;
  data: PartyBankAccountPayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/bank-accounts/${bankAccountId}`, data)
    .then((r) => r.data);
}

// Activates or retires a bank account through its status endpoint
export function setPersonBankAccountActive({
  personId,
  bankAccountId,
  isActive,
}: {
  personId: string;
  bankAccountId: string;
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/bank-accounts/${bankAccountId}/active`, { isActive })
    .then((r) => r.data);
}

export function deletePersonBankAccount({
  personId,
  bankAccountId,
}: {
  personId: string;
  bankAccountId: string;
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/org/people/${personId}/bank-accounts/${bankAccountId}`)
    .then((r) => r.data);
}

export function getPersonCommunications(id: string): Promise<PartyCommunicationsTableResponse> {
  return axios
    .get<PartyCommunicationsTableResponse>(`commerce-api/org/people/${id}/communications/table`)
    .then((r) => r.data);
}

export function createPersonCommunication({
  personId,
  data,
}: {
  personId: string;
  data: PartyCommunicationPayload;
}): Promise<PartyCommunicationRow> {
  return axios
    .post<CreateResponse<PartyCommunicationRow>>(`commerce-api/org/people/${personId}/communications`, data)
    .then((r) => r.data.data);
}

export function updatePersonCommunication({
  personId,
  communicationId,
  data,
}: {
  personId: string;
  communicationId: string;
  data: PartyCommunicationUpdatePayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/communications/${communicationId}`, data)
    .then((r) => r.data);
}

export function deletePersonCommunication({
  personId,
  communicationId,
}: {
  personId: string;
  communicationId: string;
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/org/people/${personId}/communications/${communicationId}`)
    .then((r) => r.data);
}

export function getPersonSocialProfiles(id: string): Promise<PartySocialProfilesTableResponse> {
  return axios
    .get<PartySocialProfilesTableResponse>(`commerce-api/org/people/${id}/social-profiles/table`)
    .then((r) => r.data);
}

export function createPersonSocialProfile({
  personId,
  data,
}: {
  personId: string;
  data: PartySocialProfilePayload;
}): Promise<PartySocialProfileRow> {
  return axios
    .post<CreateResponse<PartySocialProfileRow>>(`commerce-api/org/people/${personId}/social-profiles`, data)
    .then((r) => r.data.data);
}

export function updatePersonSocialProfile({
  personId,
  profileId,
  data,
}: {
  personId: string;
  profileId: string;
  data: PartySocialProfilePayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/people/${personId}/social-profiles/${profileId}`, data)
    .then((r) => r.data);
}

export function deletePersonSocialProfile({
  personId,
  profileId,
}: {
  personId: string;
  profileId: string;
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/org/people/${personId}/social-profiles/${profileId}`)
    .then((r) => r.data);
}
