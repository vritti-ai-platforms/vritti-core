import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateSupplierPurchasingOrgDto } from './create-supplier-purchasing-org.dto';

// A supplier extended from the organization workspace: the supplier comes from the path, the purchasing org is named
export class CreateOrgSupplierPurchasingOrgDto extends OmitType(CreateSupplierPurchasingOrgDto, [
  'supplierId',
] as const) {
  @ApiProperty({ description: 'The purchasing organization of the org to extend the supplier to' })
  @IsUUID('7')
  purchasingOrganizationId: string;
}
