import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const LegalEntitySelectModeValues = {
  PLAIN: 'plain',
  NOT_ENROLLED_FOR_SUPPLIER: 'notEnrolledForSupplier',
} as const;

export class LegalEntitiesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [LegalEntitySelectModeValues.PLAIN] })
  @Equals(LegalEntitySelectModeValues.PLAIN)
  mode: typeof LegalEntitySelectModeValues.PLAIN;
}

export class NotEnrolledLegalEntitiesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [LegalEntitySelectModeValues.NOT_ENROLLED_FOR_SUPPLIER] })
  @Equals(LegalEntitySelectModeValues.NOT_ENROLLED_FOR_SUPPLIER)
  mode: typeof LegalEntitySelectModeValues.NOT_ENROLLED_FOR_SUPPLIER;

  @ApiProperty({ description: 'The supplier whose legal entities are left out — those it can still be enrolled in' })
  @IsUUID('7')
  supplierId: string;
}

export const LEGAL_ENTITY_SELECT_MODES = {
  [LegalEntitySelectModeValues.PLAIN]: LegalEntitiesSelectQueryDto,
  [LegalEntitySelectModeValues.NOT_ENROLLED_FOR_SUPPLIER]: NotEnrolledLegalEntitiesSelectQueryDto,
} as const;
