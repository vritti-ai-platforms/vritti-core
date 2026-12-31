import type { UseMutationOptions, UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import type { BankAccountPayload, CreateBankAccountPayload } from '@vritti/platform-ui';
import type { NumberHolder } from '@vritti/quantum-ui/identifiers';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  AddCompanyContactPayload,
  CompanyContactRow,
  CompanyContactsTableResponse,
  UpdateCompanyContactPayload,
} from '@/schemas/companies';
import type { AddAddressPayload, PartyAddressesTableResponse, PartyAddressRow } from '@/schemas/party-addresses';
import type { PartyBankAccountRow, PartyBankAccountsTableResponse } from '@/schemas/party-bank-accounts';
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
import type {
  PartySocialProfilePayload,
  PartySocialProfileRow,
  PartySocialProfilesTableResponse,
} from '@/schemas/party-social-profiles';

type QueryHook<TResponse> = (partyId: string) => UseQueryResult<TResponse, AxiosError>;

type MutationHook<TData, TVars> = (
  partyId: string,
  options?: Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>,
) => UseMutationResult<TData, AxiosError, TVars>;

interface BaseBinding {
  permissions: { view: string; add: string; edit?: string; delete: string };
  slug: (partyId: string) => string;
  queryKey: (partyId: string) => readonly unknown[];
  emptyDescription: string;
}

export interface IdentifiersBinding extends BaseBinding {
  holder: NumberHolder;
  useList: QueryHook<PartyIdentifiersTableResponse>;
  useCreate: MutationHook<PartyIdentifierRow, AddIdentifierPayload>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface AddressesBinding extends BaseBinding {
  useList: QueryHook<PartyAddressesTableResponse>;
  useCreate: MutationHook<PartyAddressRow, AddAddressPayload>;
  useUpdate: MutationHook<SuccessResponse, { addressId: string; data: AddAddressPayload }>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface RegistrationsBinding extends BaseBinding {
  permissions: BaseBinding['permissions'] & { toggle: string };
  // Whether the party's registrations can require e-invoicing (a company's can, a person's can't)
  eInvoicing: boolean;
  useList: QueryHook<PartyRegistrationsTableResponse>;
  useCreate: MutationHook<PartyTaxRegistrationRow, PartyRegistrationPayload>;
  useUpdate: MutationHook<SuccessResponse, { registrationId: string; data: PartyRegistrationPayload }>;
  useSetActive: MutationHook<SuccessResponse, { registrationId: string; isActive: boolean }>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface LicensesBinding extends BaseBinding {
  useList: QueryHook<PartyLicensesTableResponse>;
  useCreate: MutationHook<PartyLicenseRow, PartyLicensePayload>;
  useUpdate: MutationHook<SuccessResponse, { licenseId: string; data: PartyLicensePayload }>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface BankAccountsBinding extends BaseBinding {
  permissions: BaseBinding['permissions'] & { toggle: string };
  useList: QueryHook<PartyBankAccountsTableResponse>;
  useCreate: MutationHook<PartyBankAccountRow, CreateBankAccountPayload>;
  useUpdate: MutationHook<SuccessResponse, { bankAccountId: string; data: BankAccountPayload }>;
  useSetActive: MutationHook<SuccessResponse, { bankAccountId: string; isActive: boolean }>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface CommunicationsBinding extends BaseBinding {
  useList: QueryHook<PartyCommunicationsTableResponse>;
  useCreate: MutationHook<PartyCommunicationRow, PartyCommunicationPayload>;
  useUpdate: MutationHook<SuccessResponse, { communicationId: string; data: PartyCommunicationUpdatePayload }>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface SocialProfilesBinding extends BaseBinding {
  useList: QueryHook<PartySocialProfilesTableResponse>;
  useCreate: MutationHook<PartySocialProfileRow, PartySocialProfilePayload>;
  useUpdate: MutationHook<SuccessResponse, { profileId: string; data: PartySocialProfilePayload }>;
  useRemove: MutationHook<SuccessResponse, string>;
}

export interface ContactsBinding extends BaseBinding {
  permissions: BaseBinding['permissions'] & { edit: string };
  useList: QueryHook<CompanyContactsTableResponse>;
  useCreate: MutationHook<CompanyContactRow, AddCompanyContactPayload>;
  useUpdate: MutationHook<SuccessResponse, { companyContactId: string; data: UpdateCompanyContactPayload }>;
  useRemove: MutationHook<SuccessResponse, string>;
}
