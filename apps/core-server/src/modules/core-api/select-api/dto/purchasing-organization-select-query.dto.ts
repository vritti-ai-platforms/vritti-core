import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const PurchasingOrganizationSelectModeValues = {
  PLAIN: 'plain',
  NOT_ENROLLED_FOR_SUPPLIER: 'notEnrolledForSupplier',
} as const;

export class PurchasingOrganizationsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [PurchasingOrganizationSelectModeValues.PLAIN] })
  @Equals(PurchasingOrganizationSelectModeValues.PLAIN)
  mode: typeof PurchasingOrganizationSelectModeValues.PLAIN;
}

export class NotEnrolledPurchasingOrganizationsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [PurchasingOrganizationSelectModeValues.NOT_ENROLLED_FOR_SUPPLIER] })
  @Equals(PurchasingOrganizationSelectModeValues.NOT_ENROLLED_FOR_SUPPLIER)
  mode: typeof PurchasingOrganizationSelectModeValues.NOT_ENROLLED_FOR_SUPPLIER;

  @ApiProperty({ description: 'The supplier whose purchasing orgs are left out — those it can still be enrolled in' })
  @IsUUID('7')
  supplierId: string;
}

export const PURCHASING_ORGANIZATION_SELECT_MODES = {
  [PurchasingOrganizationSelectModeValues.PLAIN]: PurchasingOrganizationsSelectQueryDto,
  [PurchasingOrganizationSelectModeValues.NOT_ENROLLED_FOR_SUPPLIER]: NotEnrolledPurchasingOrganizationsSelectQueryDto,
} as const;
