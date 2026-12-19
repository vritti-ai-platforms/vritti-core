import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const PartySelectModeValues = {
  PLAIN: 'plain',
  NOT_SUPPLIER: 'notSupplier',
} as const;

export class PartiesSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(PartySelectModeValues.PLAIN)
  mode: typeof PartySelectModeValues.PLAIN;
}

// The companies or people that can still be added as a supplier: those without a supplier record in the organization
export class NotSupplierPartiesSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(PartySelectModeValues.NOT_SUPPLIER)
  mode: typeof PartySelectModeValues.NOT_SUPPLIER;
}

export const PARTY_SELECT_MODES = {
  [PartySelectModeValues.PLAIN]: PartiesSelectQueryDto,
  [PartySelectModeValues.NOT_SUPPLIER]: NotSupplierPartiesSelectQueryDto,
} as const;

export const CompanySelectModeValues = {
  ...PartySelectModeValues,
  LEGAL_ENTITY: 'legalEntity',
} as const;

// The companies that are the organization's legal entities
export class LegalEntityCompaniesSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(CompanySelectModeValues.LEGAL_ENTITY)
  mode: typeof CompanySelectModeValues.LEGAL_ENTITY;
}

export const COMPANY_SELECT_MODES = {
  ...PARTY_SELECT_MODES,
  [CompanySelectModeValues.LEGAL_ENTITY]: LegalEntityCompaniesSelectQueryDto,
} as const;

export const PersonSelectModeValues = {
  ...PartySelectModeValues,
  CONTACT_OF: 'contactOf',
  NOT_CONTACT_OF: 'notContactOf',
} as const;

// The people linked to a company as its active contacts
export class ContactOfPeopleSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(PersonSelectModeValues.CONTACT_OF)
  mode: typeof PersonSelectModeValues.CONTACT_OF;

  @IsUUID('7')
  companyId: string;
}

// The people not yet linked to a company — the ones its Add Contact can still pick
export class NotContactOfPeopleSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(PersonSelectModeValues.NOT_CONTACT_OF)
  mode: typeof PersonSelectModeValues.NOT_CONTACT_OF;

  @IsUUID('7')
  companyId: string;
}

export const PERSON_SELECT_MODES = {
  ...PARTY_SELECT_MODES,
  [PersonSelectModeValues.CONTACT_OF]: ContactOfPeopleSelectQueryDto,
  [PersonSelectModeValues.NOT_CONTACT_OF]: NotContactOfPeopleSelectQueryDto,
} as const;
