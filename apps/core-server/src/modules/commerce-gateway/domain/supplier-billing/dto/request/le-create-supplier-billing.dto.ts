import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';
import { CreateSupplierBillingDto } from './create-supplier-billing.dto';

export class LeCreateSupplierBillingDto extends CreateSupplierBillingDto {
  @ApiProperty({ description: 'Supplier the invoice is from' })
  @IsUUID('7')
  supplierId: string;

  @ApiProperty({ description: "One of the legal entity's sites; the stock invoiced was received there" })
  @IsUUID('7')
  @IsWorkspaceSite()
  siteId: string;
}
