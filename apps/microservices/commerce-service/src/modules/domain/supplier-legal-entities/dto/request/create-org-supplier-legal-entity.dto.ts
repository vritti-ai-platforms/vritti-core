import { IsUUID } from 'class-validator';
import { CreateSupplierLegalEntityDto } from './create-supplier-legal-entity.dto';

// A supplier extended from the organization workspace, which names the legal entity instead of being one
export class CreateOrgSupplierLegalEntityDto extends CreateSupplierLegalEntityDto {
  @IsUUID('7')
  legalEntityId: string;
}
