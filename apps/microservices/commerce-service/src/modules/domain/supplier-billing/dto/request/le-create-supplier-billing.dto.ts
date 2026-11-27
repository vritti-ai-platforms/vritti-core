import { IsUUID } from 'class-validator';
import { CreateSupplierBillingDto } from './create-supplier-billing.dto';

export class LeCreateSupplierBillingDto extends CreateSupplierBillingDto {
  @IsUUID('7')
  siteId: string;
}
