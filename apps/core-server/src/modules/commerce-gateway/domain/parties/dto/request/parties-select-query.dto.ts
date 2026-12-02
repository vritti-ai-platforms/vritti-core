import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const PartySelectModeValues = {
  PLAIN: 'plain',
  NOT_SUPPLIER: 'notSupplier',
} as const;

export class PartiesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [PartySelectModeValues.PLAIN] })
  @Equals(PartySelectModeValues.PLAIN)
  mode: typeof PartySelectModeValues.PLAIN;
}

export class NotSupplierPartiesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({
    enum: [PartySelectModeValues.NOT_SUPPLIER],
    description: 'Only companies or people without a supplier record in the organization',
  })
  @Equals(PartySelectModeValues.NOT_SUPPLIER)
  mode: typeof PartySelectModeValues.NOT_SUPPLIER;
}

export const PARTY_SELECT_MODES = {
  [PartySelectModeValues.PLAIN]: PartiesSelectQueryDto,
  [PartySelectModeValues.NOT_SUPPLIER]: NotSupplierPartiesSelectQueryDto,
} as const;

export const PersonSelectModeValues = {
  ...PartySelectModeValues,
  CONTACT_OF: 'contactOf',
  NOT_CONTACT_OF: 'notContactOf',
} as const;

export class ContactOfPeopleSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [PersonSelectModeValues.CONTACT_OF], description: "Only the company's active contacts" })
  @Equals(PersonSelectModeValues.CONTACT_OF)
  mode: typeof PersonSelectModeValues.CONTACT_OF;

  @ApiProperty({ description: 'Company (COMPANY party) ID' })
  @IsUUID('7')
  companyId: string;
}

export class NotContactOfPeopleSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({
    enum: [PersonSelectModeValues.NOT_CONTACT_OF],
    description: 'Only people not yet linked to the company',
  })
  @Equals(PersonSelectModeValues.NOT_CONTACT_OF)
  mode: typeof PersonSelectModeValues.NOT_CONTACT_OF;

  @ApiProperty({ description: 'Company (COMPANY party) ID' })
  @IsUUID('7')
  companyId: string;
}

export const PERSON_SELECT_MODES = {
  ...PARTY_SELECT_MODES,
  [PersonSelectModeValues.CONTACT_OF]: ContactOfPeopleSelectQueryDto,
  [PersonSelectModeValues.NOT_CONTACT_OF]: NotContactOfPeopleSelectQueryDto,
} as const;
