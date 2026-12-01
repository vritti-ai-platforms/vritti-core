import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const LegalEntitySelectModeValues = {
  PLAIN: 'plain',
  NOT_EXTENDED_FOR_SUPPLIER: 'notExtendedForSupplier',
} as const;

export class LegalEntitiesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [LegalEntitySelectModeValues.PLAIN] })
  @Equals(LegalEntitySelectModeValues.PLAIN)
  mode: typeof LegalEntitySelectModeValues.PLAIN;
}

export class NotExtendedLegalEntitiesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [LegalEntitySelectModeValues.NOT_EXTENDED_FOR_SUPPLIER] })
  @Equals(LegalEntitySelectModeValues.NOT_EXTENDED_FOR_SUPPLIER)
  mode: typeof LegalEntitySelectModeValues.NOT_EXTENDED_FOR_SUPPLIER;

  @ApiProperty({ description: 'The supplier whose legal entities are left out — those it can still be extended to' })
  @IsUUID('7')
  supplierId: string;
}

export const LEGAL_ENTITY_SELECT_MODES = {
  [LegalEntitySelectModeValues.PLAIN]: LegalEntitiesSelectQueryDto,
  [LegalEntitySelectModeValues.NOT_EXTENDED_FOR_SUPPLIER]: NotExtendedLegalEntitiesSelectQueryDto,
} as const;
