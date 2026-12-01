import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals } from 'class-validator';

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
