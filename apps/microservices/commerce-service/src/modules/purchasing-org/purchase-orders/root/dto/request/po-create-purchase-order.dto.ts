import { CreatePurchaseOrderDto } from '@domain/purchase-orders/dto/request/create-purchase-order.dto';
import { IsUUID } from 'class-validator';

export class PoCreatePurchaseOrderDto extends CreatePurchaseOrderDto {
  @IsUUID('7')
  siteId: string;
}
