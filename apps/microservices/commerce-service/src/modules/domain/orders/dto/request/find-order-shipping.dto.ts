import { Type } from 'class-transformer';
import { IsNotEmpty, IsUUID, ValidateNested } from 'class-validator';
import { OrderPickupDto } from './order-pickup.dto';

export class FindOrderShippingDto {
  @IsUUID('7')
  @IsNotEmpty()
  orderId: string;

  @ValidateNested()
  @Type(() => OrderPickupDto)
  pickup: OrderPickupDto;
}
