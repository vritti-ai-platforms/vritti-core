import { IsUUID } from 'class-validator';
import { CreateSupplierPurchasingOrgDto } from './create-supplier-purchasing-org.dto';

// A supplier extended from the organization workspace, which names the purchasing org instead of being one
export class CreateOrgSupplierPurchasingOrgDto extends CreateSupplierPurchasingOrgDto {
  @IsUUID('7')
  purchasingOrganizationId: string;
}
