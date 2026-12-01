import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateSupplierLegalEntityDto } from './create-supplier-legal-entity.dto';

// A supplier extended from the organization workspace: the supplier comes from the path, the legal entity is named
export class CreateOrgSupplierLegalEntityDto extends OmitType(CreateSupplierLegalEntityDto, ['supplierId'] as const) {
  @ApiProperty({ description: 'The legal entity of the org to extend the supplier to' })
  @IsUUID('7')
  legalEntityId: string;
}
