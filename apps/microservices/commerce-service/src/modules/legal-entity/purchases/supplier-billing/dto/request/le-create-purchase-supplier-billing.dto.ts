import { CreatePurchaseSupplierBillingDto } from '@domain/purchases/dto/request/create-purchase-supplier-billing.dto';
import { IsUUID } from 'class-validator';

export class LeCreatePurchaseSupplierBillingDto extends CreatePurchaseSupplierBillingDto {
  @IsUUID('7')
  siteId: string;
}
