import { CreatePurchaseOrderDto } from '@domain/purchase-orders/dto/request/create-purchase-order.dto';
import { IsUUID } from 'class-validator';

export class LeCreatePurchaseOrderDto extends CreatePurchaseOrderDto {
  @IsUUID('7')
  siteId: string;

  // A purchasing org serving the legal entity, the order is raised in and bought on the supplier's terms of
  @IsUUID('7')
  purchasingOrganizationId: string;
}
