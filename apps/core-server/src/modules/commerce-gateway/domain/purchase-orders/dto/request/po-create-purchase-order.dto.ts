import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreatePurchaseOrderDto } from './create-purchase-order.dto';

export class PoCreatePurchaseOrderDto extends CreatePurchaseOrderDto {
  @ApiProperty({ description: "One of the purchasing organization's sites the order delivers to", format: 'uuid' })
  @IsUUID('7')
  siteId: string;
}
