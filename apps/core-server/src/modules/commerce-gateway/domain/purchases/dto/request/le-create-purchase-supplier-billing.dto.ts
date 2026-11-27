import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { IsLeSite } from '@/security/validators/is-le-site.validator';
import { CreatePurchaseSupplierBillingDto } from './create-purchase-supplier-billing.dto';

export class LeCreatePurchaseSupplierBillingDto extends CreatePurchaseSupplierBillingDto {
  @ApiProperty({ description: "The legal entity's site the invoiced goods were received at" })
  @IsUUID('7')
  @IsLeSite()
  siteId: string;
}
