import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';
import { CreatePurchaseOrderDto } from './create-purchase-order.dto';

export class LeCreatePurchaseOrderDto extends CreatePurchaseOrderDto {
  @ApiProperty({
    description:
      "A purchasing organization serving the legal entity; the order is raised in it, on the supplier's terms there",
  })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiProperty({ description: "The legal entity's site the purchase order is raised for" })
  @IsUUID('7')
  @IsWorkspaceSite()
  siteId: string;
}
