import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals } from 'class-validator';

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
